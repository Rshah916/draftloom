import { describe, expect, it, vi } from 'vitest';

vi.mock('electron', () => ({
  app: { isPackaged: false, getVersion: () => '1.0.0' }
}));
vi.mock('electron-updater', () => ({
  autoUpdater: {
    autoDownload: false,
    autoInstallOnAppQuit: false,
    allowDowngrade: false,
    on: vi.fn(),
    setFeedURL: vi.fn(),
    checkForUpdates: vi.fn(),
    downloadUpdate: vi.fn(),
    quitAndInstall: vi.fn()
  }
}));

import { parseGithubRepoSlug } from '../electron/main/services/updater';

describe('in-app updater GitHub repo validation', () => {
  it('accepts valid owner/repo slugs', () => {
    expect(parseGithubRepoSlug('draftloom/draftloom')).toEqual({ owner: 'draftloom', repo: 'draftloom' });
    expect(parseGithubRepoSlug('  my-org.io/app_desktop-1  ')).toEqual({ owner: 'my-org.io', repo: 'app_desktop-1' });
  });

  it('rejects empty strings, URLs, and malformed slugs', () => {
    expect(parseGithubRepoSlug('')).toBeNull();
    expect(parseGithubRepoSlug('   ')).toBeNull();
    expect(parseGithubRepoSlug('https://github.com/org/repo')).toBeNull();
    expect(parseGithubRepoSlug('org/repo/extra')).toBeNull();
    expect(parseGithubRepoSlug('just-a-name')).toBeNull();
  });
});
