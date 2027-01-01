import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import { z } from 'zod';
import { DtcgTokenDocumentSchema, type SharedLibraryItem } from '../../../src/types/editor';
import { THEME_PALETTES, ThemeConfigSchema, ThemeExportFileSchema } from '../../../src/types/theme';
import { loadDocumentState, saveDocumentState } from '../db/repositories/documents';
import { listSharedLibraries, publishSharedLibrary, removeSharedLibrary } from '../db/repositories/libraries';
import * as researchRepo from '../db/repositories/research';
import * as snapshotsRepo from '../db/repositories/snapshots';
import { sanitizeSvg } from '../services/sanitize';
import {
  checkForUpdatesNow,
  downloadUpdateNow,
  getUpdateStatus,
  installUpdateNow
} from '../services/updater';
import {
  CreateFileInputSchema,
  CreateFolderInputSchema,
  CreateProjectInputSchema,
  CreateWorkspaceInputSchema,
  ExportBackupInputSchema,
  MoveFileInputSchema,
  MoveFolderInputSchema,
  UpdateFileInputSchema,
  UpdateFolderInputSchema,
  UpdateSettingsInputSchema,
  type BootstrapPayload
} from '../../../src/types/ipc';
import type { DatabaseContext } from '../db/connection';
import {
  createFile,
  deleteFilePermanently,
  duplicateFile,
  emptyTrash,
  getFileById,
  listFiles,
  moveFile,
  restoreFile,
  trashFile,
  updateFile
} from '../db/repositories/files';
import {
  createFolder,
  createProjectFolder,
  deleteFolderPermanently,
  duplicateFolder,
  listFolders,
  moveFolder,
  restoreFolder,
  trashFolder,
  updateFolder
} from '../db/repositories/folders';
import {
  dismissRecoverySession,
  getRecoverySession,
  getUncleanSessions,
  heartbeatRecoverySession
} from '../db/repositories/recovery';
import { searchIds } from '../db/repositories/search';
import {
  clearSecret,
  getSecretStatus,
  isEncryptionAvailable,
  setSecret
} from '../db/repositories/secrets';
import { getSettings, updateSettings } from '../db/repositories/settings';
import {
  closeTab,
  listOpenTabs,
  openTab,
  reorderTabs,
  setActiveTab
} from '../db/repositories/tabs';
import {
  createWorkspace,
  ensureDefaultWorkspace,
  listWorkspaces,
  renameWorkspace
} from '../db/repositories/workspaces';
import { exportBackupToFile, importBackupFromFile } from '../services/backup';
import { logError } from '../services/logger';

function getAppInfo(dbPath: string) {
  return {
    name: 'Draftloom',
    version: app.getVersion(),
    platform: process.platform,
    arch: process.arch,
    electronVersion: process.versions.electron,
    nodeVersion: process.versions.node,
    userDataPath: app.getPath('userData'),
    dbPath,
    safeStorageAvailable: isEncryptionAvailable()
  };
}

function handle<T>(channel: string, fn: (...args: unknown[]) => T | Promise<T>): void {
  ipcMain.handle(channel, async (_event, ...args: unknown[]) => {
    try {
      return await fn(...args);
    } catch (err) {
      logError(`IPC error on ${channel}`, err);
      throw err instanceof Error ? err : new Error(String(err));
    }
  });
}

export function registerIpcHandlers(
  dbCtx: DatabaseContext,
  currentRecoverySessionId: string,
  getMainWindow: () => BrowserWindow | null,
  onActiveFileChanged: (fileId: string | null) => void
): void {
  const { db, dbPath } = dbCtx;

  handle('app:bootstrap', (): BootstrapPayload => {
    const defaultWs = ensureDefaultWorkspace(db);
    const settings = getSettings(db, defaultWs.id);
    const workspaces = listWorkspaces(db);
    const activeWorkspace =
      workspaces.find((w) => w.id === settings.activeWorkspaceId) ?? defaultWs;

    if (activeWorkspace.id !== settings.activeWorkspaceId) {
      updateSettings(db, { activeWorkspaceId: activeWorkspace.id }, defaultWs.id);
    }

    return {
      appInfo: getAppInfo(dbPath),
      settings: getSettings(db, defaultWs.id),
      workspaces,
      activeWorkspace,
      folders: listFolders(db, activeWorkspace.id),
      files: listFiles(db, activeWorkspace.id),
      openTabs: listOpenTabs(db, activeWorkspace.id),
      recoverySessions: getUncleanSessions(db, currentRecoverySessionId),
      geminiKeyStatus: getSecretStatus(db, 'gemini_api_key')
    };
  });

  handle('app:info', () => getAppInfo(dbPath));

  handle('app:openDataFolder', async () => {
    const err = await shell.openPath(path.dirname(dbPath));
    if (err) throw new Error(err);
  });

  // Workspaces
  handle('workspaces:list', () => listWorkspaces(db));
  handle('workspaces:create', (raw) => {
    const input = CreateWorkspaceInputSchema.parse(raw);
    return createWorkspace(db, input);
  });
  handle('workspaces:rename', (rawId, rawName) => {
    const id = z.string().min(1).parse(rawId);
    const name = z.string().trim().min(1).max(100).parse(rawName);
    return renameWorkspace(db, id, name);
  });

  // Folders
  handle('folders:list', (rawWsId) => listFolders(db, z.string().min(1).parse(rawWsId)));
  handle('folders:create', (raw) => createFolder(db, CreateFolderInputSchema.parse(raw)));
  handle('folders:createProject', (raw) =>
    createProjectFolder(db, CreateProjectInputSchema.parse(raw))
  );
  handle('folders:update', (raw) => updateFolder(db, UpdateFolderInputSchema.parse(raw)));
  handle('folders:move', (raw) => moveFolder(db, MoveFolderInputSchema.parse(raw)));
  handle('folders:duplicate', (rawId) => {
    const id = z.string().min(1).parse(rawId);
    return duplicateFolder(db, id, (d, srcId, newFolderId) => {
      const original = getFileById(d, srcId);
      return duplicateFile(d, srcId, newFolderId, original ? original.title : 'Untitled');
    });
  });
  handle('folders:trash', (rawId) => trashFolder(db, z.string().min(1).parse(rawId)));
  handle('folders:restore', (rawId) => restoreFolder(db, z.string().min(1).parse(rawId)));
  handle('folders:deletePermanently', (rawId) =>
    deleteFolderPermanently(db, z.string().min(1).parse(rawId))
  );

  // Files
  handle('files:list', (rawWsId) => listFiles(db, z.string().min(1).parse(rawWsId)));
  handle('files:create', (raw) => createFile(db, CreateFileInputSchema.parse(raw)));
  handle('files:update', (raw) => updateFile(db, UpdateFileInputSchema.parse(raw)));
  handle('files:move', (raw) => moveFile(db, MoveFileInputSchema.parse(raw)));
  handle('files:duplicate', (rawId) => duplicateFile(db, z.string().min(1).parse(rawId)));
  handle('files:trash', (rawId) => trashFile(db, z.string().min(1).parse(rawId)));
  handle('files:restore', (rawId) => restoreFile(db, z.string().min(1).parse(rawId)));
  handle('files:deletePermanently', (rawId) =>
    deleteFilePermanently(db, z.string().min(1).parse(rawId))
  );
  handle('files:emptyTrash', (rawWsId) => emptyTrash(db, z.string().min(1).parse(rawWsId)));

  // Tabs
  handle('tabs:open', (rawWsId, rawFileId) => {
    const wsId = z.string().min(1).parse(rawWsId);
    const fileId = z.string().min(1).parse(rawFileId);
    onActiveFileChanged(fileId);
    heartbeatRecoverySession(db, currentRecoverySessionId, fileId);
    return openTab(db, wsId, fileId);
  });
  handle('tabs:close', (rawWsId, rawFileId) => {
    const tabs = closeTab(db, z.string().min(1).parse(rawWsId), z.string().min(1).parse(rawFileId));
    const active = tabs.find((t) => t.isActive)?.fileId ?? null;
    onActiveFileChanged(active);
    return tabs;
  });
  handle('tabs:setActive', (rawWsId, rawFileId) => {
    const wsId = z.string().min(1).parse(rawWsId);
    const fileId = z.string().min(1).nullable().parse(rawFileId);
    onActiveFileChanged(fileId);
    heartbeatRecoverySession(db, currentRecoverySessionId, fileId);
    return setActiveTab(db, wsId, fileId);
  });
  handle('tabs:reorder', (rawWsId, rawIds) =>
    reorderTabs(db, z.string().min(1).parse(rawWsId), z.array(z.string().min(1)).parse(rawIds))
  );

  // Search
  handle('search:query', (rawWsId, rawQuery) => {
    const wsId = z.string().min(1).parse(rawWsId);
    const query = z.string().max(200).parse(rawQuery);
    const { folderIds, fileIds } = searchIds(db, wsId, query);
    const folderSet = new Set(folderIds);
    const fileSet = new Set(fileIds);
    const folders = listFolders(db, wsId).filter((f) => !f.isTrashed && folderSet.has(f.id));
    const files = listFiles(db, wsId).filter((f) => !f.isTrashed && fileSet.has(f.id));
    return { query, folders, files };
  });

  // Settings
  handle('settings:get', () => {
    const ws = ensureDefaultWorkspace(db);
    return getSettings(db, ws.id);
  });
  handle('settings:update', (raw) => {
    const ws = ensureDefaultWorkspace(db);
    const updated = updateSettings(db, UpdateSettingsInputSchema.parse(raw), ws.id);
    const win = getMainWindow();
    if (win && !win.isDestroyed() && process.platform === 'win32' && typeof win.setTitleBarOverlay === 'function') {
      const preset = updated.themeConfig.preset === 'system' ? (updated.appTheme === 'light' ? 'light' : 'dark') : updated.themeConfig.preset;
      const palette = THEME_PALETTES[preset];
      win.setTitleBarOverlay({
        color: palette.tokens.bgTabstrip,
        symbolColor: palette.tokens.textMuted,
        height: 48
      });
    }
    return updated;
  });

  // Secrets (safeStorage)
  handle('secrets:getGeminiStatus', () => getSecretStatus(db, 'gemini_api_key'));
  handle('secrets:setGeminiKey', (rawKey) => {
    const key = z.string().trim().min(1, 'Please enter an API key').max(512).parse(rawKey);
    return setSecret(db, 'gemini_api_key', key);
  });
  handle('secrets:clearGeminiKey', () => clearSecret(db, 'gemini_api_key'));

  // Backup export/import (.draftloom ZIP)
  handle('backup:export', async (raw) => {
    const input = ExportBackupInputSchema.parse(raw);
    const win = getMainWindow();
    const defaultName =
      input.scope === 'workspace'
        ? 'draftloom-workspace-backup.draftloom'
        : input.scope === 'folder'
          ? 'draftloom-folder-backup.draftloom'
          : 'draftloom-file-backup.draftloom';

    const saveOpts: Electron.SaveDialogOptions = {
      title: 'Export Draftloom Backup',
      defaultPath: path.join(app.getPath('documents'), defaultName),
      filters: [{ name: 'Draftloom Project Backup', extensions: ['draftloom'] }]
    };
    const res = win
      ? await dialog.showSaveDialog(win, saveOpts)
      : await dialog.showSaveDialog(saveOpts);

    if (res.canceled || !res.filePath) {
      return { canceled: true, exportedFolders: 0, exportedFiles: 0 };
    }

    const stats = await exportBackupToFile(db, {
      scope: input.scope,
      workspaceId: input.workspaceId,
      targetId: input.targetId,
      destPath: res.filePath,
      appVersion: app.getVersion()
    });
    return { canceled: false, filePath: res.filePath, ...stats };
  });

  handle('backup:import', async (rawWsId, rawTargetFolderId) => {
    const workspaceId = z.string().min(1).parse(rawWsId);
    const targetFolderId = z.string().min(1).nullable().parse(rawTargetFolderId);
    const win = getMainWindow();
    const openOpts: Electron.OpenDialogOptions = {
      title: 'Import Draftloom Backup',
      properties: ['openFile'],
      filters: [{ name: 'Draftloom Project Backup', extensions: ['draftloom', 'zip'] }]
    };
    const res = win
      ? await dialog.showOpenDialog(win, openOpts)
      : await dialog.showOpenDialog(openOpts);

    if (res.canceled || res.filePaths.length === 0) {
      return { canceled: true, exportedFolders: 0, exportedFiles: 0, importedFolders: 0, importedFiles: 0 };
    }
    const stats = await importBackupFromFile(db, {
      srcPath: res.filePaths[0],
      workspaceId,
      targetFolderId
    });
    return {
      canceled: false,
      filePath: res.filePaths[0],
      exportedFolders: 0,
      exportedFiles: 0,
      ...stats
    };
  });

  // Theme JSON export/import
  handle('theme:export', async (rawTheme, rawName) => {
    const theme = ThemeConfigSchema.parse(rawTheme);
    const name = z.string().trim().min(1).max(80).default('Custom Draftloom Theme').parse(rawName);
    const win = getMainWindow();
    const saveOpts: Electron.SaveDialogOptions = {
      title: 'Export Draftloom Theme',
      defaultPath: path.join(app.getPath('documents'), 'draftloom-theme.json'),
      filters: [{ name: 'Draftloom Theme JSON', extensions: ['json'] }]
    };
    const res = win ? await dialog.showSaveDialog(win, saveOpts) : await dialog.showSaveDialog(saveOpts);
    if (res.canceled || !res.filePath) {
      return { canceled: true };
    }
    const payload = {
      format: 'draftloom-theme' as const,
      version: 1 as const,
      name,
      theme
    };
    fs.writeFileSync(res.filePath, JSON.stringify(payload, null, 2), 'utf8');
    return { canceled: false, filePath: res.filePath };
  });

  handle('theme:import', async () => {
    const win = getMainWindow();
    const openOpts: Electron.OpenDialogOptions = {
      title: 'Import Draftloom Theme',
      properties: ['openFile'],
      filters: [{ name: 'Draftloom Theme JSON', extensions: ['json'] }]
    };
    const res = win ? await dialog.showOpenDialog(win, openOpts) : await dialog.showOpenDialog(openOpts);
    if (res.canceled || res.filePaths.length === 0) {
      return { canceled: true };
    }
    const text = fs.readFileSync(res.filePaths[0], 'utf8');
    const parsed = ThemeExportFileSchema.parse(JSON.parse(text));
    return { canceled: false, name: parsed.name, theme: parsed.theme };
  });

  // Phase 2: Design Editor document load/save
  const assetsRoot = path.join(app.getPath('userData'), 'assets');
  fs.mkdirSync(assetsRoot, { recursive: true });

  handle('doc:load', (rawFileId) => loadDocumentState(db, z.string().min(1).parse(rawFileId)));

  handle('doc:save', (rawInput) => {
    const schema = z.object({
      fileId: z.string().min(1),
      yjsUpdateBase64: z.string(),
      activePageId: z.string().nullable(),
      pages: z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          sortOrder: z.number(),
          backgroundColor: z.string(),
          tokenModeId: z.string().nullable()
        })
      ),
      sections: z.array(
        z.object({
          id: z.string(),
          pageId: z.string(),
          name: z.string(),
          color: z.string(),
          x: z.number(),
          y: z.number(),
          width: z.number(),
          height: z.number(),
          isReadyForDev: z.boolean()
        })
      ),
      frames: z.array(
        z.object({
          id: z.string(),
          pageId: z.string(),
          sectionId: z.string().nullable(),
          name: z.string(),
          x: z.number(),
          y: z.number(),
          width: z.number(),
          height: z.number(),
          isReadyForDev: z.boolean()
        })
      ),
      thumbnailDataUrl: z.string().nullable().optional()
    });
    return saveDocumentState(db, assetsRoot, schema.parse(rawInput));
  });

  // Phase 2: Import image or sanitized SVG into userData/assets
  handle('assets:importMedia', async (rawWsId, rawFileId) => {
    const workspaceId = z.string().min(1).parse(rawWsId);
    const fileId = z.string().min(1).parse(rawFileId);
    const win = getMainWindow();
    const opts: Electron.OpenDialogOptions = {
      title: 'Import Image or SVG',
      properties: ['openFile'],
      filters: [{ name: 'Images & SVG', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'] }]
    };
    const res = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts);
    if (res.canceled || res.filePaths.length === 0) {
      return { canceled: true };
    }
    const srcPath = res.filePaths[0];
    const ext = path.extname(srcPath).toLowerCase();
    const baseName = path.basename(srcPath);
    const mediaDir = path.join(assetsRoot, 'media');
    fs.mkdirSync(mediaDir, { recursive: true });

    const assetId = `ast_${crypto.randomUUID()}`;
    if (ext === '.svg') {
      const sanitized = sanitizeSvg(fs.readFileSync(srcPath, 'utf8'));
      const destRel = `media/${assetId}.svg`;
      const destPath = path.join(assetsRoot, destRel);
      const buf = Buffer.from(sanitized, 'utf8');
      fs.writeFileSync(destPath, buf);
      const sha = crypto.createHash('sha256').update(buf).digest('hex');
      db.prepare(
        `INSERT INTO assets (id, workspace_id, folder_id, file_id, name, mime_type, file_path, sha256, size_bytes, source, created_at)
         VALUES (?, ?, NULL, ?, ?, 'image/svg+xml', ?, ?, ?, 'svg', ?)`
      ).run(assetId, workspaceId, fileId, baseName, destRel, sha, buf.byteLength, new Date().toISOString());
      return {
        canceled: false,
        kind: 'svg' as const,
        name: baseName,
        assetUrl: `app-asset://local/${encodeURIComponent(destRel)}`,
        svgText: sanitized,
        mimeType: 'image/svg+xml'
      };
    }

    const buf = fs.readFileSync(srcPath);
    const destRel = `media/${assetId}${ext}`;
    fs.writeFileSync(path.join(assetsRoot, destRel), buf);
    const sha = crypto.createHash('sha256').update(buf).digest('hex');
    const mimeMap: Record<string, string> = {
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.webp': 'image/webp',
      '.gif': 'image/gif'
    };
    const mime = mimeMap[ext] ?? 'application/octet-stream';
    db.prepare(
      `INSERT INTO assets (id, workspace_id, folder_id, file_id, name, mime_type, file_path, sha256, size_bytes, source, created_at)
       VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, 'upload', ?)`
    ).run(assetId, workspaceId, fileId, baseName, mime, destRel, sha, buf.byteLength, new Date().toISOString());

    return {
      canceled: false,
      kind: 'image' as const,
      name: baseName,
      assetUrl: `app-asset://local/${encodeURIComponent(destRel)}`,
      mimeType: mime
    };
  });

  // Phase 2: Export PNG/WebP/SVG/JSON/PDF
  handle('export:writeBinary', async (raw) => {
    const input = z
      .object({
        defaultName: z.string().min(1),
        dataUrl: z.string().min(1),
        extension: z.enum(['png', 'webp'])
      })
      .parse(raw);
    const win = getMainWindow();
    const saveOpts: Electron.SaveDialogOptions = {
      title: `Export ${input.extension.toUpperCase()}`,
      defaultPath: path.join(app.getPath('documents'), input.defaultName),
      filters: [{ name: `${input.extension.toUpperCase()} Image`, extensions: [input.extension] }]
    };
    const res = win ? await dialog.showSaveDialog(win, saveOpts) : await dialog.showSaveDialog(saveOpts);
    if (res.canceled || !res.filePath) return { canceled: true };
    const b64 = input.dataUrl.replace(/^data:image\/[a-z+]+;base64,/i, '');
    fs.writeFileSync(res.filePath, Buffer.from(b64, 'base64'));
    return { canceled: false, filePath: res.filePath };
  });

  handle('export:writeText', async (raw) => {
    const input = z
      .object({
        defaultName: z.string().min(1),
        content: z.string(),
        extension: z.enum(['svg', 'json', 'css', 'html', 'tsx']),
        filterName: z.string().min(1)
      })
      .parse(raw);
    const win = getMainWindow();
    const saveOpts: Electron.SaveDialogOptions = {
      title: `Export ${input.extension.toUpperCase()}`,
      defaultPath: path.join(app.getPath('documents'), input.defaultName),
      filters: [{ name: input.filterName, extensions: [input.extension] }]
    };
    const res = win ? await dialog.showSaveDialog(win, saveOpts) : await dialog.showSaveDialog(saveOpts);
    if (res.canceled || !res.filePath) return { canceled: true };
    fs.writeFileSync(res.filePath, input.content, 'utf8');
    return { canceled: false, filePath: res.filePath };
  });

  handle('export:pdf', async (raw) => {
    const input = z
      .object({
        defaultName: z.string().min(1),
        html: z.string().min(1),
        landscape: z.boolean().optional()
      })
      .parse(raw);
    const win = getMainWindow();
    const saveOpts: Electron.SaveDialogOptions = {
      title: 'Export PDF',
      defaultPath: path.join(app.getPath('documents'), input.defaultName),
      filters: [{ name: 'PDF Document', extensions: ['pdf'] }]
    };
    const res = win ? await dialog.showSaveDialog(win, saveOpts) : await dialog.showSaveDialog(saveOpts);
    if (res.canceled || !res.filePath) return { canceled: true };

    const printWin = new BrowserWindow({
      show: false,
      width: 1200,
      height: 800,
      webPreferences: {
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        javascript: false
      }
    });
    try {
      await printWin.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(input.html)}`);
      const pdfBytes = await printWin.webContents.printToPDF({
        printBackground: true,
        landscape: input.landscape ?? true,
        pageSize: 'A4'
      });
      fs.writeFileSync(res.filePath, pdfBytes);
      return { canceled: false, filePath: res.filePath };
    } finally {
      printWin.destroy();
    }
  });

  handle('tokens:importJson', async () => {
    const win = getMainWindow();
    const opts: Electron.OpenDialogOptions = {
      title: 'Import Design Tokens JSON',
      properties: ['openFile'],
      filters: [{ name: 'JSON Token File', extensions: ['json'] }]
    };
    const res = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts);
    if (res.canceled || res.filePaths.length === 0) return { canceled: true };
    const text = fs.readFileSync(res.filePaths[0], 'utf8');
    const doc = DtcgTokenDocumentSchema.parse(JSON.parse(text));
    return { canceled: false, doc };
  });

  // Phase 2: Shared Component / Style / Variable Libraries across files
  handle('libraries:list', (rawWsId) =>
    listSharedLibraries(db, z.string().min(1).parse(rawWsId))
  );
  handle('libraries:publish', (raw) => {
    const schema = z.object({
      workspaceId: z.string().min(1),
      sourceFileId: z.string().min(1),
      name: z.string().trim().min(1).max(120),
      payload: z.object({}).passthrough()
    });
    const parsed = schema.parse(raw);
    return publishSharedLibrary(db, {
      workspaceId: parsed.workspaceId,
      sourceFileId: parsed.sourceFileId,
      name: parsed.name,
      payload: parsed.payload as Omit<
        SharedLibraryItem,
        'id' | 'workspaceId' | 'sourceFileId' | 'sourceFileTitle' | 'name' | 'updatedAt'
      >
    });
  });
  handle('libraries:remove', (rawId) =>
    removeSharedLibrary(db, z.string().min(1).parse(rawId))
  );

  // Phase 8: Unlimited Local Version History
  handle('snapshots:list', (fid) => snapshotsRepo.listSnapshots(db, z.string().min(1).parse(fid)));
  handle('snapshots:createNamed', (fid, label, note) =>
    snapshotsRepo.createNamedSnapshotFromCurrent(
      db,
      z.string().min(1).parse(fid),
      z.string().min(1).max(120).parse(label),
      z.string().max(400).optional().parse(note)
    )
  );
  handle('snapshots:restore', (fid, sid) =>
    snapshotsRepo.restoreSnapshot(db, z.string().min(1).parse(fid), z.string().min(1).parse(sid))
  );
  handle('snapshots:delete', (sid) => snapshotsRepo.deleteSnapshot(db, z.string().min(1).parse(sid)));

  // Phase 4: Research Board & Case Studies
  handle('research:listInterviews', (wsId) => researchRepo.listInterviews(db, z.string().min(1).parse(wsId)));
  handle('research:createInterview', (raw) =>
    researchRepo.createInterview(
      db,
      z
        .object({
          workspaceId: z.string().min(1),
          fileId: z.string().nullable().optional(),
          participantAlias: z.string().min(1),
          summary: z.string().optional(),
          notesMarkdown: z.string().optional(),
          tags: z.array(z.string()).optional()
        })
        .parse(raw)
    )
  );
  handle('research:deleteInterview', (id) => researchRepo.deleteInterview(db, z.string().min(1).parse(id)));
  handle('research:listInsights', (wsId) => researchRepo.listInsights(db, z.string().min(1).parse(wsId)));
  handle('research:createInsight', (raw) =>
    researchRepo.createInsight(
      db,
      z
        .object({
          workspaceId: z.string().min(1),
          fileId: z.string().nullable().optional(),
          boardNodeId: z.string().nullable().optional(),
          title: z.string().min(1),
          body: z.string().optional(),
          theme: z.string().nullable().optional(),
          severity: z.enum(['low', 'medium', 'high', 'critical']).optional(),
          isAiAssumption: z.boolean().optional()
        })
        .parse(raw)
    )
  );
  handle('research:verifyInsight', (id) => researchRepo.verifyInsight(db, z.string().min(1).parse(id)));
  handle('research:deleteInsight', (id) => researchRepo.deleteInsight(db, z.string().min(1).parse(id)));
  handle('research:listFrames', (wsId) => researchRepo.listWorkspaceFrames(db, z.string().min(1).parse(wsId)));
  handle('research:listLinks', (wsId) => researchRepo.listInsightLinks(db, z.string().min(1).parse(wsId)));
  handle('research:linkInsight', (raw) =>
    researchRepo.linkInsightToFrame(
      db,
      z
        .object({
          insightId: z.string().min(1),
          fileId: z.string().min(1),
          pageId: z.string().min(1),
          frameId: z.string().min(1),
          note: z.string().optional()
        })
        .parse(raw)
    )
  );
  handle('research:unlinkInsight', (id) => researchRepo.unlinkInsightScreen(db, z.string().min(1).parse(id)));
  handle('research:listComments', (fid) => researchRepo.listComments(db, z.string().min(1).parse(fid)));
  handle('research:addComment', (raw) =>
    researchRepo.addComment(
      db,
      z
        .object({
          fileId: z.string().min(1),
          body: z.string().min(1),
          authorName: z.string().optional(),
          parentCommentId: z.string().nullable().optional(),
          targetNodeId: z.string().nullable().optional()
        })
        .parse(raw)
    )
  );
  handle('research:toggleCommentResolved', (id, resolved) =>
    researchRepo.toggleCommentResolved(db, z.string().min(1).parse(id), z.boolean().parse(resolved))
  );
  handle('research:getVotes', (fid) => researchRepo.getVoteCounts(db, z.string().min(1).parse(fid)));
  handle('research:addVote', (fid, nid) =>
    researchRepo.addVote(db, z.string().min(1).parse(fid), z.string().min(1).parse(nid))
  );
  handle('research:clearVotes', (fid) => researchRepo.clearVotes(db, z.string().min(1).parse(fid)));
  handle('research:listCaseStudies', (wsId) => researchRepo.listCaseStudies(db, z.string().min(1).parse(wsId)));
  handle('research:saveCaseStudy', (raw) =>
    researchRepo.saveCaseStudy(
      db,
      z
        .object({
          id: z.string().optional(),
          workspaceId: z.string().min(1),
          title: z.string().min(1),
          subtitle: z.string(),
          sections: z.object({
            problem: z.string(),
            process: z.string(),
            interviewIds: z.array(z.string()),
            insightIds: z.array(z.string()),
            frameIds: z.array(z.string()),
            outcomes: z.string()
          }),
          themePreset: z.enum(['editorial-light', 'studio-dark'])
        })
        .parse(raw)
    )
  );

  // Crash recovery
  handle('recovery:dismiss', (rawId) =>
    dismissRecoverySession(db, z.string().min(1).parse(rawId))
  );
  handle('recovery:restore', (rawId) => {
    const id = z.string().min(1).parse(rawId);
    const session = getRecoverySession(db, id);
    if (!session) return null;
    let file = session.file_id ? getFileById(db, session.file_id) : null;
    if (file && file.isTrashed) {
      file = null;
    }
    dismissRecoverySession(db, id);
    if (file) {
      openTab(db, file.workspaceId, file.id);
    }
    return file;
  });

  // In-app updates (opt-in GitHub Releases via electron-updater)
  handle('updater:getStatus', () => getUpdateStatus());
  handle('updater:check', () => checkForUpdatesNow());
  handle('updater:download', () => downloadUpdateNow());
  handle('updater:install', () => {
    installUpdateNow();
  });
}
