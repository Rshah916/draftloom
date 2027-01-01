import { app, type BrowserWindow } from 'electron';
import { autoUpdater } from 'electron-updater';
import type { SqliteDatabase } from '../db/connection';
import { getSettings } from '../db/repositories/settings';
import { logError, logInfo } from './logger';
import type { UpdateStatusPayload } from '../../../src/types/domain';

export function parseGithubRepoSlug(raw: string): { owner: string; repo: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const match = /^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/.exec(trimmed);
  if (!match) return null;
  return { owner: match[1], repo: match[2] };
}

let currentStatus: UpdateStatusPayload = { state: 'idle' };
let listenersBound = false;
let windowGetter: () => BrowserWindow | null = () => null;
let dbRef: SqliteDatabase | null = null;
let fallbackWsId = '';

function emit(next: UpdateStatusPayload): UpdateStatusPayload {
  currentStatus = next;
  const win = windowGetter();
  if (win && !win.isDestroyed()) {
    win.webContents.send('updater:status', next);
  }
  return next;
}

function formatError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (/ENOTFOUND|ERR_INTERNET_DISCONNECTED|EAI_AGAIN|fetch failed/i.test(msg)) {
    return 'Offline or unable to reach GitHub Releases. Draftloom still works fully offline.';
  }
  if (/404|Cannot find latest/i.test(msg)) {
    return 'No published release found yet for that GitHub repository (check repo name and latest.yml asset).';
  }
  return msg.slice(0, 220);
}

export function initUpdater(
  db: SqliteDatabase,
  defaultWorkspaceId: string,
  getMainWindow: () => BrowserWindow | null
): void {
  dbRef = db;
  fallbackWsId = defaultWorkspaceId;
  windowGetter = getMainWindow;

  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;
  autoUpdater.allowDowngrade = false;

  if (!listenersBound) {
    listenersBound = true;
    autoUpdater.on('checking-for-update', () => {
      emit({ state: 'checking', message: 'Checking GitHub Releases…' });
    });
    autoUpdater.on('update-available', (info) => {
      const notes =
        typeof info.releaseNotes === 'string'
          ? info.releaseNotes
          : Array.isArray(info.releaseNotes)
            ? info.releaseNotes.map((r) => r.note ?? '').join('\n')
            : undefined;
      emit({
        state: 'available',
        version: info.version,
        releaseNotes: notes,
        message: `Draftloom v${info.version} is available to download.`,
        checkedAt: new Date().toISOString()
      });
    });
    autoUpdater.on('update-not-available', () => {
      emit({
        state: 'up-to-date',
        version: app.getVersion(),
        message: `You're up to date (v${app.getVersion()}).`,
        checkedAt: new Date().toISOString()
      });
    });
    autoUpdater.on('download-progress', (p) => {
      emit({
        ...currentStatus,
        state: 'downloading',
        progress: Math.round(p.percent),
        message: `Downloading update… ${Math.round(p.percent)}%`
      });
    });
    autoUpdater.on('update-downloaded', (info) => {
      emit({
        state: 'downloaded',
        version: info.version,
        progress: 100,
        message: `v${info.version} downloaded — restart to install (local data is kept).`
      });
    });
    autoUpdater.on('error', (err) => {
      logError('Auto-updater error', err);
      emit({
        state: 'error',
        message: formatError(err),
        checkedAt: new Date().toISOString()
      });
    });
  }

  // Only check on startup if user explicitly enabled it AND configured a real repo
  const settings = getSettings(db, defaultWorkspaceId);
  if (app.isPackaged && settings.autoCheckUpdates && parseGithubRepoSlug(settings.updateRepo)) {
    setTimeout(() => {
      checkForUpdatesNow().catch(() => {});
    }, 6000);
  }
}

export function getUpdateStatus(): UpdateStatusPayload {
  return currentStatus;
}

export async function checkForUpdatesNow(): Promise<UpdateStatusPayload> {
  if (!dbRef) return emit({ state: 'error', message: 'Updater not initialized.' });
  const settings = getSettings(dbRef, fallbackWsId);
  const parsed = parseGithubRepoSlug(settings.updateRepo);
  if (!parsed) {
    return emit({
      state: 'unconfigured',
      message: 'Enter a public GitHub repository (owner/repo) first to check for updates.'
    });
  }
  if (!app.isPackaged) {
    return emit({
      state: 'error',
      message: 'In-app updates run in the installed Draftloom app (.exe / .dmg), not dev mode.'
    });
  }

  try {
    logInfo(`Checking updates from github:${parsed.owner}/${parsed.repo}`);
    autoUpdater.setFeedURL({
      provider: 'github',
      owner: parsed.owner,
      repo: parsed.repo
    });
    await autoUpdater.checkForUpdates();
    return currentStatus;
  } catch (err) {
    return emit({
      state: 'error',
      message: formatError(err),
      checkedAt: new Date().toISOString()
    });
  }
}

export async function downloadUpdateNow(): Promise<UpdateStatusPayload> {
  if (currentStatus.state !== 'available') return currentStatus;
  try {
    emit({ ...currentStatus, state: 'downloading', progress: 0, message: 'Starting download…' });
    await autoUpdater.downloadUpdate();
    return currentStatus;
  } catch (err) {
    return emit({ state: 'error', message: formatError(err) });
  }
}

export function installUpdateNow(): void {
  if (currentStatus.state !== 'downloaded') return;
  autoUpdater.quitAndInstall(false, true);
}
