import { create } from 'zustand';
import type {
  AppInfo,
  AppSettings,
  AppTheme,
  FileType,
  RecoverySessionInfo,
  SecretStatus,
  UiMode
} from '@/types/domain';
import { DEFAULT_THEME_CONFIG, THEME_PALETTES, type ThemeConfig } from '@/types/theme';
import { applyThemeToDocument } from '@/lib/applyTheme';
import { getDraftloomAPI } from '@/lib/api';

export type ContextMenuTarget =
  | { kind: 'file'; fileId: string; inTrash: boolean }
  | { kind: 'folder'; folderId: string; inTrash: boolean }
  | { kind: 'empty'; folderId: string | null };

export type ActiveModal =
  | { kind: 'none' }
  | { kind: 'new-folder'; parentId: string | null }
  | { kind: 'new-project'; parentId: string | null }
  | { kind: 'new-file'; fileType: FileType; folderId: string | null }
  | { kind: 'rename-folder'; folderId: string }
  | { kind: 'rename-file'; fileId: string }
  | { kind: 'move-folder'; folderId: string }
  | { kind: 'move-file'; fileId: string }
  | { kind: 'new-workspace' }
  | { kind: 'confirm-delete'; targetKind: 'file' | 'folder' | 'empty-trash'; id?: string; label: string };

interface UiState {
  appInfo: AppInfo | null;
  settings: AppSettings;
  systemPrefersDark: boolean;
  geminiKeyStatus: SecretStatus;
  recoverySessions: RecoverySessionInfo[];
  isOnline: boolean;
  commandPaletteOpen: boolean;
  tourOpen: boolean;
  contextMenu: { x: number; y: number; target: ContextMenuTarget } | null;
  modal: ActiveModal;

  hydrateFromBootstrap: (payload: {
    appInfo: AppInfo;
    settings: AppSettings;
    geminiKeyStatus: SecretStatus;
    recoverySessions: RecoverySessionInfo[];
  }) => void;
  setSystemPrefersDark: (prefersDark: boolean) => void;
  setOnline: (online: boolean) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setTourOpen: (open: boolean) => void;
  openContextMenu: (x: number, y: number, target: ContextMenuTarget) => void;
  closeContextMenu: () => void;
  openModal: (modal: ActiveModal) => void;
  closeModal: () => void;
  updateSettings: (partial: Partial<AppSettings>) => Promise<void>;
  updateThemeConfig: (partial: Partial<ThemeConfig>, persist?: boolean) => Promise<void>;
  applyPresetTheme: (preset: ThemeConfig['preset']) => Promise<void>;
  toggleTheme: () => Promise<void>;
  toggleUiMode: () => Promise<void>;
  setGeminiKey: (key: string) => Promise<SecretStatus>;
  clearGeminiKey: () => Promise<SecretStatus>;
  dismissRecovery: (sessionId: string) => Promise<void>;
  setRecoverySessions: (sessions: RecoverySessionInfo[]) => void;
}

const DEFAULT_SETTINGS: AppSettings = {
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
  activeWorkspaceId: '',
  updateRepo: 'Rshah916/draftloom',
  autoCheckUpdates: false
};

function getSystemDark(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return true;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export const useUiStore = create<UiState>((set, get) => ({
  appInfo: null,
  settings: DEFAULT_SETTINGS,
  systemPrefersDark: getSystemDark(),
  geminiKeyStatus: {
    key: 'gemini_api_key',
    configured: false,
    encryptionAvailable: false,
    updatedAt: null
  },
  recoverySessions: [],
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  commandPaletteOpen: false,
  tourOpen: false,
  contextMenu: null,
  modal: { kind: 'none' },

  hydrateFromBootstrap: ({ appInfo, settings, geminiKeyStatus, recoverySessions }) => {
    const sysDark = getSystemDark();
    applyThemeToDocument(settings.themeConfig, sysDark);
    set({
      appInfo,
      settings,
      systemPrefersDark: sysDark,
      geminiKeyStatus,
      recoverySessions,
      tourOpen: !settings.tourCompleted
    });
  },

  setSystemPrefersDark: (prefersDark) => {
    set({ systemPrefersDark: prefersDark });
    applyThemeToDocument(get().settings.themeConfig, prefersDark);
  },

  setOnline: (isOnline) => set({ isOnline }),
  setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
  setTourOpen: (tourOpen) => set({ tourOpen }),
  openContextMenu: (x, y, target) => set({ contextMenu: { x, y, target } }),
  closeContextMenu: () => set({ contextMenu: null }),
  openModal: (modal) => set({ modal, contextMenu: null }),
  closeModal: () => set({ modal: { kind: 'none' } }),

  updateSettings: async (partial) => {
    const mergedTheme = partial.themeConfig ?? get().settings.themeConfig;
    const palette = applyThemeToDocument(mergedTheme, get().systemPrefersDark);
    const nextLegacyTheme: AppTheme = palette.isDark ? 'dark' : 'light';
    const next = await getDraftloomAPI().updateSettings({
      ...partial,
      appTheme: partial.appTheme ?? nextLegacyTheme,
      themeConfig: partial.themeConfig
    });
    applyThemeToDocument(next.themeConfig, get().systemPrefersDark);
    set({ settings: next });
  },

  updateThemeConfig: async (partial, persist = true) => {
    const prev = get().settings.themeConfig;
    const nextConfig: ThemeConfig = { ...prev, ...partial };
    const palette = applyThemeToDocument(nextConfig, get().systemPrefersDark);
    const nextLegacy: AppTheme = palette.isDark ? 'dark' : 'light';
    set((s) => ({
      settings: { ...s.settings, appTheme: nextLegacy, themeConfig: nextConfig }
    }));
    if (persist) {
      const saved = await getDraftloomAPI().updateSettings({
        appTheme: nextLegacy,
        themeConfig: nextConfig
      });
      set({ settings: saved });
    }
  },

  applyPresetTheme: async (preset) => {
    const sysDark = get().systemPrefersDark;
    const palette =
      preset === 'system'
        ? sysDark
          ? THEME_PALETTES.dark
          : THEME_PALETTES.light
        : THEME_PALETTES[preset];
    await get().updateThemeConfig({
      preset,
      accentColor: palette.defaultAccent
    });
  },

  toggleTheme: async () => {
    const current = get().settings.themeConfig;
    const palette = applyThemeToDocument(current, get().systemPrefersDark);
    await get().applyPresetTheme(palette.isDark ? 'light' : 'dark');
  },

  toggleUiMode: async () => {
    const nextMode: UiMode = get().settings.uiMode === 'pro' ? 'simple' : 'pro';
    await get().updateSettings({ uiMode: nextMode });
  },

  setGeminiKey: async (key) => {
    const status = await getDraftloomAPI().setGeminiKey(key);
    set({ geminiKeyStatus: status });
    return status;
  },

  clearGeminiKey: async () => {
    const status = await getDraftloomAPI().clearGeminiKey();
    set({ geminiKeyStatus: status });
    return status;
  },

  dismissRecovery: async (sessionId) => {
    await getDraftloomAPI().dismissRecoverySession(sessionId);
    set((s) => ({
      recoverySessions: s.recoverySessions.filter((r) => r.id !== sessionId)
    }));
  },

  setRecoverySessions: (recoverySessions) => set({ recoverySessions })
}));
