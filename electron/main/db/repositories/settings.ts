import type { SqliteDatabase } from '../connection';
import type { AppSettings, AppTheme, BrowserViewMode, SortDir, SortField, UiMode } from '../../../../src/types/domain';
import type { UpdateSettingsInput } from '../../../../src/types/ipc';
import { DEFAULT_THEME_CONFIG, ThemeConfigSchema, type ThemeConfig } from '../../../../src/types/theme';

const DEFAULTS: Omit<AppSettings, 'activeWorkspaceId'> = {
  uiMode: 'pro',
  appTheme: 'dark',
  themeConfig: DEFAULT_THEME_CONFIG,
  viewMode: 'grid',
  sortBy: 'updated_at',
  sortDir: 'desc',
  tourCompleted: false,
  nudgeSmall: 1,
  nudgeLarge: 8,
  gridBase: 8,
  updateRepo: 'Rshah916/draftloom',
  autoCheckUpdates: false
};

function readRaw(db: SqliteDatabase, key: string): unknown {
  const row = db.prepare('SELECT value_json FROM app_settings WHERE key = ?').get(key) as
    | { value_json: string }
    | undefined;
  if (!row) return undefined;
  try {
    return JSON.parse(row.value_json);
  } catch {
    return undefined;
  }
}

function writeRaw(db: SqliteDatabase, key: string, value: unknown): void {
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO app_settings (key, value_json, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`
  ).run(key, JSON.stringify(value), now);
}

export function getSettings(db: SqliteDatabase, fallbackWorkspaceId: string): AppSettings {
  const legacyTheme = (readRaw(db, 'appTheme') as AppTheme) ?? DEFAULTS.appTheme;
  const rawThemeConfig = readRaw(db, 'themeConfig');
  const parsedTheme = ThemeConfigSchema.safeParse(rawThemeConfig);
  const themeConfig: ThemeConfig = parsedTheme.success
    ? parsedTheme.data
    : {
        ...DEFAULT_THEME_CONFIG,
        preset: legacyTheme === 'light' ? 'light' : 'dark',
        accentColor: legacyTheme === 'light' ? '#2563EB' : '#5B93FF'
      };

  return {
    uiMode: (readRaw(db, 'uiMode') as UiMode) ?? DEFAULTS.uiMode,
    appTheme: legacyTheme,
    themeConfig,
    viewMode: (readRaw(db, 'viewMode') as BrowserViewMode) ?? DEFAULTS.viewMode,
    sortBy: (readRaw(db, 'sortBy') as SortField) ?? DEFAULTS.sortBy,
    sortDir: (readRaw(db, 'sortDir') as SortDir) ?? DEFAULTS.sortDir,
    tourCompleted: Boolean(readRaw(db, 'tourCompleted') ?? DEFAULTS.tourCompleted),
    nudgeSmall: Number(readRaw(db, 'nudgeSmall') ?? DEFAULTS.nudgeSmall),
    nudgeLarge: Number(readRaw(db, 'nudgeLarge') ?? DEFAULTS.nudgeLarge),
    gridBase: Number(readRaw(db, 'gridBase') ?? DEFAULTS.gridBase),
    activeWorkspaceId: String(readRaw(db, 'activeWorkspaceId') ?? fallbackWorkspaceId),
    updateRepo: String(readRaw(db, 'updateRepo') ?? DEFAULTS.updateRepo),
    autoCheckUpdates: Boolean(readRaw(db, 'autoCheckUpdates') ?? DEFAULTS.autoCheckUpdates)
  };
}

export function updateSettings(
  db: SqliteDatabase,
  input: UpdateSettingsInput,
  fallbackWorkspaceId: string
): AppSettings {
  const tx = db.transaction(() => {
    for (const [key, value] of Object.entries(input)) {
      if (value !== undefined) {
        writeRaw(db, key, value);
      }
    }
  });
  tx();
  return getSettings(db, fallbackWorkspaceId);
}
