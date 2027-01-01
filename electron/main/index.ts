import fs from 'node:fs';
import path from 'node:path';
import { app, BrowserWindow, net, protocol, shell } from 'electron';
import { pathToFileURL } from 'node:url';
import { closeDatabase, openDatabase, type DatabaseContext } from './db/connection';
import { heartbeatRecoverySession, markSessionCleanExit, startRecoverySession } from './db/repositories/recovery';
import { ensureDefaultWorkspace } from './db/repositories/workspaces';
import { seedInitialWorkspaceData } from './db/seed';
import { registerIpcHandlers } from './ipc';
import { buildApplicationMenu } from './menu';
import { initLogger, logError, logInfo } from './services/logger';
import { initUpdater } from './services/updater';

let mainWindow: BrowserWindow | null = null;
let dbCtx: DatabaseContext | null = null;
let recoverySessionId: string | null = null;
let heartbeatTimer: NodeJS.Timeout | null = null;
let lastActiveFileId: string | null = null;

// Must be registered before app is ready
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'app-asset',
    privileges: {
      secure: true,
      standard: true,
      supportFetchAPI: true
    }
  }
]);

const singleInstanceLock = app.requestSingleInstanceLock();
if (!singleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

function getAssetsRoot(): string {
  const dir = path.join(app.getPath('userData'), 'assets');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function registerAssetProtocol(): void {
  const assetsRoot = path.resolve(getAssetsRoot());
  protocol.handle('app-asset', (request) => {
    const url = new URL(request.url);
    const relative = decodeURIComponent(url.pathname).replace(/^\/+/, '');
    const resolved = path.resolve(assetsRoot, relative);
    if (!resolved.startsWith(assetsRoot + path.sep)) {
      return new Response('Forbidden', { status: 403 });
    }
    if (!fs.existsSync(resolved)) {
      return new Response('Not Found', { status: 404 });
    }
    return net.fetch(pathToFileURL(resolved).toString());
  });
}

function createWindow(): BrowserWindow {
  const isMac = process.platform === 'darwin';
  const isWin = process.platform === 'win32';
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 620,
    show: false,
    title: 'Draftloom',
    backgroundColor: '#0E1013',
    autoHideMenuBar: true,
    titleBarStyle: isMac ? 'hiddenInset' : 'hidden',
    titleBarOverlay: isWin
      ? { color: '#13161B', symbolColor: '#94A3B8', height: 40 }
      : undefined,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: false
    }
  });
  win.setMenuBarVisibility(false);

  // Restrict external navigation strictly
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) {
      shell.openExternal(url).catch(() => {});
    }
    return { action: 'deny' };
  });

  win.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('file://') && !url.startsWith('http://localhost:') && !url.startsWith('http://127.0.0.1:')) {
      event.preventDefault();
    }
  });

  win.once('ready-to-show', () => {
    win.show();
  });

  win.on('closed', () => {
    mainWindow = null;
  });

  if (process.env.ELECTRON_RENDERER_URL) {
    win.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    win.loadFile(path.join(__dirname, '../renderer/index.html'));
  }

  const captureDir = process.env.DRAFTLOOM_CAPTURE_DIR;
  if (captureDir) {
    win.webContents.once('did-finish-load', async () => {
      try {
        fs.mkdirSync(captureDir, { recursive: true });
        const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
        await sleep(1200);
        // Close tour overlay if visible for clean screenshots
        await win.webContents.executeJavaScript(`
          (() => {
            const btns = Array.from(document.querySelectorAll('button'));
            const skip = btns.find(b => b.textContent?.trim() === 'Skip');
            if (skip) skip.click();
          })();
        `);
        await sleep(400);
        // Dark Home
        const darkHome = await win.webContents.capturePage();
        fs.writeFileSync(path.join(captureDir, 'home-dark.png'), darkHome.toPNG());
        // Light Home
        await win.webContents.executeJavaScript(`
          (() => {
            const btn = document.querySelector('button[aria-label="Toggle light or dark theme"]');
            if (btn) btn.click();
          })();
        `);
        await sleep(500);
        const lightHome = await win.webContents.capturePage();
        fs.writeFileSync(path.join(captureDir, 'home-light.png'), lightHome.toPNG());
        // Light Settings (Appearance)
        await win.webContents.executeJavaScript(`
          (() => {
            const btns = Array.from(document.querySelectorAll('button'));
            const s = btns.find(b => b.textContent?.trim() === 'Settings');
            if (s) s.click();
          })();
        `);
        await sleep(500);
        const lightSettings = await win.webContents.capturePage();
        fs.writeFileSync(path.join(captureDir, 'settings-light.png'), lightSettings.toPNG());
        // Dark Settings (Appearance)
        await win.webContents.executeJavaScript(`
          (() => {
            const btn = document.querySelector('button[aria-label="Toggle light or dark theme"]');
            if (btn) btn.click();
          })();
        `);
        await sleep(500);
        const darkSettings = await win.webContents.capturePage();
        fs.writeFileSync(path.join(captureDir, 'settings-dark.png'), darkSettings.toPNG());
        // Open Design Editor on a real design file
        await win.webContents.executeJavaScript(`
          (() => {
            const btns = Array.from(document.querySelectorAll('button'));
            const rec = btns.find(b => b.textContent?.trim() === 'Recents');
            if (rec) rec.click();
          })();
        `);
        await sleep(400);
        await win.webContents.executeJavaScript(`
          (() => {
            const cards = Array.from(document.querySelectorAll('div'));
            const card = cards.find(d => d.textContent?.includes('Core Flows') && d.getAttribute('draggable') === 'true');
            if (card) card.click();
          })();
        `);
        await sleep(1600);
        const editorShot = await win.webContents.capturePage();
        fs.writeFileSync(path.join(captureDir, 'editor-dark.png'), editorShot.toPNG());
        // Select Hero Headline in Layers so Inspector shows full selection properties
        await win.webContents.executeJavaScript(`
          (() => {
            const spans = Array.from(document.querySelectorAll('span'));
            const hl = spans.find(s => s.textContent?.trim() === 'Hero Headline');
            if (hl) hl.click();
          })();
        `);
        await sleep(400);
        const editorSelShot = await win.webContents.capturePage();
        fs.writeFileSync(path.join(captureDir, 'editor-selected-dark.png'), editorSelShot.toPNG());
        // Switch Left Panel to Assets tab to verify Pages / Layers / Assets
        await win.webContents.executeJavaScript(`
          (() => {
            const btns = Array.from(document.querySelectorAll('button'));
            const a = btns.find(b => b.textContent?.trim() === 'Assets');
            if (a) a.click();
          })();
        `);
        await sleep(300);
        const editorAssetsShot = await win.webContents.capturePage();
        fs.writeFileSync(path.join(captureDir, 'editor-assets-dark.png'), editorAssetsShot.toPNG());
        // Switch Right Inspector to Proto tab for Phase 3 verification
        await win.webContents.executeJavaScript(`
          (() => {
            const btns = Array.from(document.querySelectorAll('button'));
            const p = btns.find(b => b.textContent?.trim() === 'Proto');
            if (p) p.click();
          })();
        `);
        await sleep(400);
        const protoShot = await win.webContents.capturePage();
        fs.writeFileSync(path.join(captureDir, 'proto-tab-dark.png'), protoShot.toPNG());
        // Capture Design Systems Library (Phase 5)
        await win.webContents.executeJavaScript(`
          (() => {
            const btns = Array.from(document.querySelectorAll('button'));
            const home = btns.find(b => b.getAttribute('title') === 'Home');
            if (home) home.click();
          })();
        `);
        await sleep(300);
        await win.webContents.executeJavaScript(`
          (() => {
            const btns = Array.from(document.querySelectorAll('button'));
            const ds = btns.find(b => b.textContent?.trim() === 'Design Systems');
            if (ds) ds.click();
          })();
        `);
        await sleep(400);
        const libShot = await win.webContents.capturePage();
        fs.writeFileSync(path.join(captureDir, 'library-dark.png'), libShot.toPNG());
        // Capture Research Board (Phase 4)
        await win.webContents.executeJavaScript(`
          (() => {
            const btns = Array.from(document.querySelectorAll('button'));
            const rec = btns.find(b => b.textContent?.trim() === 'Recents');
            if (rec) rec.click();
          })();
        `);
        await sleep(300);
        await win.webContents.executeJavaScript(`
          (() => {
            const cards = Array.from(document.querySelectorAll('div'));
            const wb = cards.find(d => d.textContent?.includes('User Interviews') && d.getAttribute('draggable') === 'true');
            if (wb) wb.click();
          })();
        `);
        await sleep(1000);
        const wbShot = await win.webContents.capturePage();
        fs.writeFileSync(path.join(captureDir, 'whiteboard-dark.png'), wbShot.toPNG());
      } catch (err) {
        logError('Screenshot capture failed', err);
      } finally {
        app.quit();
      }
    });
  }

  return win;
}

app.whenReady().then(() => {
  const userDataPath = app.getPath('userData');
  initLogger(userDataPath);
  logInfo(`Starting Draftloom v${app.getVersion()} on ${process.platform}/${process.arch}`);

  const dbPath = path.join(userDataPath, 'draftloom.db');
  dbCtx = openDatabase(dbPath);
  const ws = ensureDefaultWorkspace(dbCtx.db);
  seedInitialWorkspaceData(dbCtx.db, ws.id);

  recoverySessionId = startRecoverySession(dbCtx.db, ws.id);
  heartbeatTimer = setInterval(() => {
    if (dbCtx && recoverySessionId) {
      try {
        heartbeatRecoverySession(dbCtx.db, recoverySessionId, lastActiveFileId);
      } catch (err) {
        logError('Heartbeat failed', err);
      }
    }
  }, 30_000);

  registerAssetProtocol();
  registerIpcHandlers(
    dbCtx,
    recoverySessionId,
    () => mainWindow,
    (fileId) => {
      lastActiveFileId = fileId;
    }
  );
  buildApplicationMenu(() => mainWindow);
  mainWindow = createWindow();
  initUpdater(dbCtx.db, ws.id, () => mainWindow);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
  if (dbCtx && recoverySessionId) {
    try {
      markSessionCleanExit(dbCtx.db, recoverySessionId);
    } catch (err) {
      logError('Failed to mark clean exit', err);
    }
  }
  closeDatabase(dbCtx);
  dbCtx = null;
});
