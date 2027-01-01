import { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Download,
  FolderOpen,
  KeyRound,
  Monitor,
  Palette,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Wifi,
  WifiOff
} from 'lucide-react';
import type { UpdateStatusPayload } from '@/types/domain';
import { useUiStore } from '@/store/uiStore';
import { useWorkspaceStore } from '@/store/workspaceStore';
import { useToastStore } from '@/store/toastStore';
import {
  ACCENT_SWATCHES,
  DEFAULT_THEME_CONFIG,
  THEME_PALETTES,
  TOOLBAR_ACCENTS,
  type ThemeConfig,
  type ThemePresetId,
  type ToolbarAccentId
} from '@/types/theme';
import { getContrastRatio, getReadableOnAccent } from '@/lib/colorContrast';
import { getDraftloomAPI } from '@/lib/api';

const THEME_OPTIONS: Array<{
  id: ThemePresetId;
  label: string;
  description: string;
  previewBg: string;
  previewCard: string;
  previewText: string;
  previewAccent: string;
}> = [
  {
    id: 'light',
    label: 'Light',
    description: 'Clean studio daylight',
    previewBg: THEME_PALETTES.light.tokens.bgApp,
    previewCard: THEME_PALETTES.light.tokens.bgSurface,
    previewText: THEME_PALETTES.light.tokens.text,
    previewAccent: THEME_PALETTES.light.defaultAccent
  },
  {
    id: 'dark',
    label: 'Dark',
    description: 'Neutral slate obsidian',
    previewBg: THEME_PALETTES.dark.tokens.bgApp,
    previewCard: THEME_PALETTES.dark.tokens.bgSurface,
    previewText: THEME_PALETTES.dark.tokens.text,
    previewAccent: THEME_PALETTES.dark.defaultAccent
  },
  {
    id: 'midnight',
    label: 'Midnight',
    description: 'Deep navy focus mode',
    previewBg: THEME_PALETTES.midnight.tokens.bgApp,
    previewCard: THEME_PALETTES.midnight.tokens.bgSurface,
    previewText: THEME_PALETTES.midnight.tokens.text,
    previewAccent: THEME_PALETTES.midnight.defaultAccent
  },
  {
    id: 'warm',
    label: 'Warm',
    description: 'Soft drafting paper',
    previewBg: THEME_PALETTES.warm.tokens.bgApp,
    previewCard: THEME_PALETTES.warm.tokens.bgSurface,
    previewText: THEME_PALETTES.warm.tokens.text,
    previewAccent: THEME_PALETTES.warm.defaultAccent
  },
  {
    id: 'high-contrast',
    label: 'High contrast',
    description: 'Maximum legibility',
    previewBg: THEME_PALETTES['high-contrast'].tokens.bgApp,
    previewCard: THEME_PALETTES['high-contrast'].tokens.bgSurface,
    previewText: THEME_PALETTES['high-contrast'].tokens.text,
    previewAccent: THEME_PALETTES['high-contrast'].defaultAccent
  },
  {
    id: 'system',
    label: 'Follow system',
    description: 'Matches OS appearance',
    previewBg: 'linear-gradient(135deg, #F5F6F8 50%, #121418 50%)',
    previewCard: '#FFFFFF',
    previewText: '#0F172A',
    previewAccent: '#2563EB'
  }
];

export function SettingsScreen() {
  const appInfo = useUiStore((s) => s.appInfo);
  const settings = useUiStore((s) => s.settings);
  const isOnline = useUiStore((s) => s.isOnline);
  const geminiKeyStatus = useUiStore((s) => s.geminiKeyStatus);
  const updateSettings = useUiStore((s) => s.updateSettings);
  const updateThemeConfig = useUiStore((s) => s.updateThemeConfig);
  const applyPresetTheme = useUiStore((s) => s.applyPresetTheme);
  const setGeminiKey = useUiStore((s) => s.setGeminiKey);
  const clearGeminiKey = useUiStore((s) => s.clearGeminiKey);
  const setTourOpen = useUiStore((s) => s.setTourOpen);

  const activeWorkspace = useWorkspaceStore((s) => s.activeWorkspace);
  const refreshWorkspaceData = useWorkspaceStore((s) => s.refreshWorkspaceData);
  const toast = useToastStore((s) => s.push);

  const [apiKeyInput, setApiKeyInput] = useState('');
  const [savingKey, setSavingKey] = useState(false);
  const [repoInput, setRepoInput] = useState(settings.updateRepo ?? '');
  const [updateStatus, setUpdateStatus] = useState<UpdateStatusPayload>({ state: 'idle' });

  useEffect(() => {
    setRepoInput(settings.updateRepo ?? '');
  }, [settings.updateRepo]);

  useEffect(() => {
    const api = getDraftloomAPI();
    api.getUpdateStatus().then(setUpdateStatus).catch(() => {});
    return api.onUpdateStatus(setUpdateStatus);
  }, []);

  const theme = settings.themeConfig;
  const accentText = getReadableOnAccent(theme.accentColor);
  const accentContrast = getContrastRatio(theme.accentColor, accentText);

  const handleSaveKey = async () => {
    if (!apiKeyInput.trim()) return;
    setSavingKey(true);
    try {
      await setGeminiKey(apiKeyInput.trim());
      setApiKeyInput('');
      toast({ tone: 'success', message: 'Gemini API key encrypted with OS safeStorage.' });
    } catch (err) {
      toast({ tone: 'error', message: err instanceof Error ? err.message : 'Failed to save API key' });
    } finally {
      setSavingKey(false);
    }
  };

  const handleExportTheme = async () => {
    try {
      const res = await getDraftloomAPI().exportTheme(theme, `Draftloom ${theme.preset}`);
      if (!res.canceled) {
        toast({ tone: 'success', message: 'Theme exported as JSON.' });
      }
    } catch (err) {
      toast({ tone: 'error', message: err instanceof Error ? err.message : 'Export failed' });
    }
  };

  const handleImportTheme = async () => {
    try {
      const res = await getDraftloomAPI().importTheme();
      if (!res.canceled && res.theme) {
        await updateThemeConfig(res.theme);
        toast({ tone: 'success', message: `Applied imported theme "${res.name ?? 'Custom'}".` });
      }
    } catch (err) {
      toast({ tone: 'error', message: err instanceof Error ? err.message : 'Invalid theme JSON file' });
    }
  };

  return (
    <div
      className="h-full overflow-y-auto bg-[var(--dl-bg-app)]"
      style={{ padding: 'var(--dl-pad-page)' }}
    >
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <h1 className="dl-t-xl font-semibold tracking-tight text-[var(--dl-text)]">Settings</h1>
          <p className="dl-t-sm mt-1 text-[var(--dl-text-muted)]">
            Every design feature in Draftloom is free with no limits or paywalls.
          </p>
        </div>

        {/* APPEARANCE & THEMES (with live preview + JSON export/import) */}
        <section className="dl-r-lg space-y-6 bg-[var(--dl-bg-surface)] p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Palette className="h-5 w-5 text-[var(--dl-accent)]" />
              <div>
                <h2 className="dl-t-base font-semibold text-[var(--dl-text)]">Appearance</h2>
                <p className="dl-t-xs text-[var(--dl-text-muted)]">
                  Changes apply instantly across every screen and save locally.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={handleImportTheme} className={outlineBtn}>
                <Upload className="h-4 w-4" /> Import JSON
              </button>
              <button type="button" onClick={handleExportTheme} className={outlineBtn}>
                <Download className="h-4 w-4" /> Export JSON
              </button>
              <button
                type="button"
                onClick={() => updateThemeConfig(DEFAULT_THEME_CONFIG)}
                className={outlineBtn}
                title="Reset appearance to defaults"
              >
                <RotateCcw className="h-4 w-4" /> Reset
              </button>
            </div>
          </div>

          {/* 6 Theme preset cards */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {THEME_OPTIONS.map((opt) => {
              const selected = theme.preset === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => applyPresetTheme(opt.id)}
                  className={`dl-r-lg overflow-hidden text-left transition-all ${
                    selected ? 'ring-2 ring-[var(--dl-accent)]' : 'ring-1 ring-[var(--dl-border)] hover:ring-[var(--dl-border-strong)]'
                  }`}
                >
                  <div
                    className="relative flex h-16 items-end p-2"
                    style={{ background: opt.previewBg }}
                  >
                    <div
                      className="flex h-10 w-full items-center gap-2 rounded-md px-2 shadow-sm"
                      style={{ backgroundColor: opt.previewCard }}
                    >
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: opt.previewAccent }}
                      />
                      <span
                        className="h-2 w-16 rounded-full opacity-75"
                        style={{ backgroundColor: opt.previewText }}
                      />
                    </div>
                    {selected && (
                      <span
                        className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full"
                        style={{
                          backgroundColor: theme.accentColor,
                          color: accentText
                        }}
                      >
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                    {opt.id === 'system' && (
                      <span className="absolute left-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-white/90 text-slate-800 shadow-sm">
                        <Monitor className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                  <div className="bg-[var(--dl-bg-input)] px-3 py-2">
                    <div className="dl-t-sm font-semibold text-[var(--dl-text)]">{opt.label}</div>
                    <div className="dl-t-xs text-[var(--dl-text-muted)]">{opt.description}</div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Custom Accent Color */}
          <div className="space-y-2 border-t border-[var(--dl-border)] pt-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="dl-t-sm font-medium text-[var(--dl-text)]">Accent color</span>
              <span className="dl-t-xs text-[var(--dl-text-muted)]">
                Button text contrast: {accentContrast.toFixed(1)}:1{' '}
                {accentContrast >= 4.5 ? '(AA)' : '(Adjust recommended)'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {ACCENT_SWATCHES.map((swatch) => {
                const active = theme.accentColor.toLowerCase() === swatch.hex.toLowerCase();
                return (
                  <button
                    key={swatch.hex}
                    type="button"
                    title={swatch.label}
                    aria-label={`Set accent color to ${swatch.label}`}
                    onClick={() => updateThemeConfig({ accentColor: swatch.hex })}
                    className={`h-8 w-8 rounded-full transition-transform hover:scale-110 ${
                      active ? 'ring-2 ring-[var(--dl-text)] ring-offset-2 ring-offset-[var(--dl-bg-surface)]' : ''
                    }`}
                    style={{ backgroundColor: swatch.hex }}
                  />
                );
              })}
              <label className="dl-r flex h-8 cursor-pointer items-center gap-2 bg-[var(--dl-bg-input)] px-2">
                <input
                  type="color"
                  value={theme.accentColor}
                  onChange={(e) => updateThemeConfig({ accentColor: e.target.value })}
                  className="h-5 w-5 cursor-pointer border-0 bg-transparent p-0"
                  aria-label="Pick custom accent color"
                />
                <span className="dl-t-xs font-mono text-[var(--dl-text)]">
                  {theme.accentColor.toUpperCase()}
                </span>
              </label>
            </div>
          </div>

          {/* Editor Toolbar + Accent (Pink / Blue / Emerald) */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--dl-border)] pt-6">
            <div>
              <div className="dl-t-sm font-medium text-[var(--dl-text)]">Toolbar insert accent</div>
              <div className="dl-t-xs text-[var(--dl-text-muted)]">
                Color glow for the floating bottom toolbar&apos;s <span className="font-mono">+</span> button in design files.
              </div>
            </div>
            <div className="flex items-center gap-2">
              {(Object.keys(TOOLBAR_ACCENTS) as ToolbarAccentId[]).map((id) => {
                const spec = TOOLBAR_ACCENTS[id];
                const active = (theme.toolbarAccent ?? 'pink') === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => updateThemeConfig({ toolbarAccent: id })}
                    className={`dl-r dl-t-xs flex h-9 items-center gap-2 px-3 font-medium transition-colors ${
                      active
                        ? 'bg-[var(--dl-bg-input)] text-[var(--dl-text)] ring-2 ring-[var(--dl-accent)]'
                        : 'bg-[var(--dl-bg-input)] text-[var(--dl-text-secondary)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]'
                    }`}
                  >
                    <span
                      className="h-4 w-4 rounded-full"
                      style={{ background: spec.gradient, boxShadow: active ? spec.glow : 'none' }}
                    />
                    <span>{spec.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Density, Corner Radius, Interface Font Size */}
          <div className="grid grid-cols-1 gap-6 border-t border-[var(--dl-border)] pt-6 md:grid-cols-3">
            <div className="space-y-2">
              <div className="dl-t-sm font-medium text-[var(--dl-text)]">Density</div>
              <div className="dl-r flex bg-[var(--dl-bg-input)] p-1">
                {(['compact', 'comfortable'] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => updateThemeConfig({ density: d })}
                    className={`dl-r-sm dl-t-xs flex-1 py-2 font-medium capitalize transition-colors ${
                      theme.density === d
                        ? 'bg-[var(--dl-bg-surface)] text-[var(--dl-text)]'
                        : 'text-[var(--dl-text-muted)] hover:text-[var(--dl-text)]'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="dl-t-sm font-medium text-[var(--dl-text)]">Corner radius</span>
                <span className="dl-t-xs font-mono text-[var(--dl-text-muted)]">
                  {theme.cornerRadius}px
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={16}
                step={2}
                value={theme.cornerRadius}
                onChange={(e) =>
                  updateThemeConfig({ cornerRadius: Number(e.target.value) }, true)
                }
                className="w-full accent-[var(--dl-accent)]"
                aria-label="Corner radius"
              />
            </div>

            <div className="space-y-2">
              <div className="dl-t-sm font-medium text-[var(--dl-text)]">Interface font size</div>
              <div className="dl-r flex bg-[var(--dl-bg-input)] p-1">
                {(
                  [
                    { id: 'compact', label: 'Small' },
                    { id: 'default', label: 'Default' },
                    { id: 'large', label: 'Large' }
                  ] as Array<{ id: ThemeConfig['fontSizeScale']; label: string }>
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => updateThemeConfig({ fontSizeScale: f.id })}
                    className={`dl-r-sm dl-t-xs flex-1 py-2 font-medium transition-colors ${
                      theme.fontSizeScale === f.id
                        ? 'bg-[var(--dl-bg-surface)] text-[var(--dl-text)]'
                        : 'text-[var(--dl-text-muted)] hover:text-[var(--dl-text)]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Live Preview Strip */}
          <div className="dl-r-lg flex flex-wrap items-center justify-between gap-4 bg-[var(--dl-bg-app)] p-4">
            <div className="min-w-0">
              <div className="dl-t-xs font-semibold uppercase tracking-wide text-[var(--dl-text-muted)]">
                Live preview
              </div>
              <div className="dl-t-base mt-1 font-semibold text-[var(--dl-text)]">
                Draftloom studio surfaces
              </div>
              <div className="dl-t-sm text-[var(--dl-text-secondary)]">
                Neutral layers, single accent, 8pt spacing, AA contrast.
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="dl-r dl-t-xs bg-[var(--dl-bg-chip)] px-3 py-2 font-medium text-[var(--dl-text)]">
                Folder chip
              </span>
              <span className="dl-r dl-t-sm bg-[var(--dl-accent)] px-4 py-2 font-medium text-[var(--dl-accent-text)]">
                Primary action
              </span>
            </div>
          </div>
        </section>

        {/* Pro Mode Switch (moved from top bar — NOT a paywall!) */}
        <section className="dl-r-lg space-y-4 bg-[var(--dl-bg-surface)] p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="dl-t-base font-semibold text-[var(--dl-text)]">Pro mode</h2>
              <p className="dl-t-sm mt-1 text-[var(--dl-text-muted)]">
                Shows dense controls and pro shortcuts by default. Turn off for a simpler beginner layout. All features are free in both modes.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.uiMode === 'pro'}
              onClick={() => updateSettings({ uiMode: settings.uiMode === 'pro' ? 'simple' : 'pro' })}
              className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
                settings.uiMode === 'pro' ? 'bg-[var(--dl-accent)]' : 'bg-[var(--dl-bg-input)]'
              }`}
            >
              <span
                className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                  settings.uiMode === 'pro' ? 'left-6' : 'left-1'
                }`}
              />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 border-t border-[var(--dl-border)] pt-4 sm:grid-cols-3">
            <label className="block">
              <span className="dl-t-xs mb-1 block text-[var(--dl-text-secondary)]">Small nudge (px)</span>
              <input
                type="number"
                min={1}
                max={16}
                value={settings.nudgeSmall}
                onChange={(e) =>
                  updateSettings({ nudgeSmall: Math.min(16, Math.max(1, Number(e.target.value) || 1)) })
                }
                className={numInput}
              />
            </label>
            <label className="block">
              <span className="dl-t-xs mb-1 block text-[var(--dl-text-secondary)]">
                Big nudge (Shift, px)
              </span>
              <input
                type="number"
                min={2}
                max={64}
                value={settings.nudgeLarge}
                onChange={(e) =>
                  updateSettings({ nudgeLarge: Math.min(64, Math.max(2, Number(e.target.value) || 8)) })
                }
                className={numInput}
              />
            </label>
            <label className="block">
              <span className="dl-t-xs mb-1 block text-[var(--dl-text-secondary)]">Base grid (pt)</span>
              <input
                type="number"
                min={2}
                max={32}
                value={settings.gridBase}
                onChange={(e) =>
                  updateSettings({ gridBase: Math.min(32, Math.max(2, Number(e.target.value) || 8)) })
                }
                className={numInput}
              />
            </label>
          </div>
        </section>

        {/* Optional Gemini Free-Tier Key */}
        <section className="dl-r-lg space-y-4 bg-[var(--dl-bg-surface)] p-6">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-[var(--dl-accent)]" />
            <h2 className="dl-t-base font-semibold text-[var(--dl-text)]">Gemini API Key (Free tier, optional)</h2>
          </div>
          <p className="dl-t-sm text-[var(--dl-text-secondary)]">
            Stored encrypted with OS <code className="dl-r-sm bg-[var(--dl-bg-input)] px-1.5 py-0.5">safeStorage</code> and never exposed to the renderer. When free-tier limits are reached, AI stops and shows a message — never switches to paid usage.
          </p>
          <div className="dl-t-xs flex items-center gap-2 text-[var(--dl-text-secondary)]">
            <ShieldCheck
              className={`h-4 w-4 ${
                geminiKeyStatus.encryptionAvailable ? 'text-[var(--dl-success)]' : 'text-[var(--dl-warn)]'
              }`}
            />
            <span>
              OS encryption: {geminiKeyStatus.encryptionAvailable ? 'Available' : 'Unavailable'}
            </span>
            {geminiKeyStatus.configured && (
              <span className="ml-auto inline-flex items-center gap-1 font-medium text-[var(--dl-success)]">
                <CheckCircle2 className="h-4 w-4" /> Key stored securely
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              type="password"
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder={geminiKeyStatus.configured ? 'Replace stored key…' : 'Paste your free-tier Gemini API key…'}
              className="dl-r dl-t-sm min-w-[220px] flex-1 bg-[var(--dl-bg-input)] px-3 py-2 text-[var(--dl-text)] placeholder:text-[var(--dl-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--dl-accent)]"
            />
            <button
              type="button"
              disabled={!apiKeyInput.trim() || savingKey || !geminiKeyStatus.encryptionAvailable}
              onClick={handleSaveKey}
              className="dl-r dl-t-sm bg-[var(--dl-accent)] px-4 py-2 font-medium text-[var(--dl-accent-text)] hover:bg-[var(--dl-accent-hover)] disabled:opacity-40"
            >
              Save key
            </button>
            {geminiKeyStatus.configured && (
              <button
                type="button"
                onClick={async () => {
                  await clearGeminiKey();
                  toast({ tone: 'info', message: 'Gemini API key removed.' });
                }}
                className="dl-r dl-t-sm flex items-center gap-2 bg-[var(--dl-danger-soft)] px-3 py-2 font-medium text-[var(--dl-danger)]"
              >
                <Trash2 className="h-4 w-4" /> Remove
              </button>
            )}
          </div>
        </section>

        {/* Local MCP Server (Phase 10 — 100% Free & Offline) */}
        <section className="dl-r-lg space-y-3 bg-[var(--dl-bg-surface)] p-6">
          <h2 className="dl-t-base font-semibold text-[var(--dl-text)]">Local MCP Server (AI coding tools)</h2>
          <p className="dl-t-sm text-[var(--dl-text-secondary)]">
            Read-only local stdio server so tools like Cursor, Claude Desktop, or Antigravity can inspect your Draftloom files, layers, and design tokens offline with zero API fees.
          </p>
          <pre className="dl-r dl-t-xs overflow-x-auto bg-[var(--dl-bg-input)] p-3 font-mono text-[var(--dl-text)]">
{`{
  "mcpServers": {
    "draftloom": {
      "command": "node",
      "args": ["<path-to-draftloom>/mcp-server/draftloom-mcp.mjs", "--db", "${appInfo?.dbPath?.replace(/\\/g, '\\\\') ?? '<userData>/draftloom.db'}"]
    }
  }
}`}
          </pre>
        </section>

        {/* In-App Updates (Free public GitHub Releases via electron-updater) */}
        <section className="dl-r-lg space-y-4 bg-[var(--dl-bg-surface)] p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="dl-t-base flex items-center gap-2 font-semibold text-[var(--dl-text)]">
                <RefreshCw className="h-4 w-4 text-[var(--dl-accent)]" /> Updates
              </h2>
              <p className="dl-t-sm mt-1 text-[var(--dl-text-muted)]">
                Check for new versions inside Draftloom using free public GitHub Releases (delta downloads — local data is kept).
              </p>
            </div>
            {appInfo && (
              <span className="dl-r dl-t-xs bg-[var(--dl-bg-input)] px-2.5 py-1 font-mono text-[var(--dl-text)]">
                v{appInfo.version}
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <input
              value={repoInput}
              onChange={(e) => setRepoInput(e.target.value)}
              placeholder="GitHub repo (owner/repo, e.g. yourname/draftloom)"
              className="dl-r dl-t-sm min-w-[240px] flex-1 bg-[var(--dl-bg-input)] px-3 py-2 font-mono text-[var(--dl-text)] placeholder:text-[var(--dl-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--dl-accent)]"
            />
            <button
              type="button"
              onClick={async () => {
                try {
                  await updateSettings({ updateRepo: repoInput.trim() });
                  toast({ tone: 'success', message: repoInput.trim() ? 'Saved update repository' : 'Cleared update repository' });
                } catch (err) {
                  toast({ tone: 'error', message: err instanceof Error ? err.message : 'Invalid owner/repo format' });
                }
              }}
              className={outlineBtn}
            >
              Save repo
            </button>
            <button
              type="button"
              disabled={updateStatus.state === 'checking' || updateStatus.state === 'downloading'}
              onClick={async () => {
                const res = await getDraftloomAPI().checkForUpdates();
                setUpdateStatus(res);
              }}
              className="dl-r dl-t-sm flex h-9 items-center gap-2 bg-[var(--dl-accent)] px-3.5 font-medium text-[var(--dl-accent-text)] hover:bg-[var(--dl-accent-hover)] disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${updateStatus.state === 'checking' ? 'animate-spin' : ''}`} />
              Check for updates
            </button>
          </div>

          <label className="dl-t-xs flex items-center justify-between text-[var(--dl-text-secondary)]">
            <span>Check automatically on startup (only when a repo is set)</span>
            <input
              type="checkbox"
              checked={Boolean(settings.autoCheckUpdates)}
              onChange={(e) => updateSettings({ autoCheckUpdates: e.target.checked })}
            />
          </label>

          {updateStatus.state !== 'idle' && (
            <div className="dl-r space-y-2 bg-[var(--dl-bg-input)] p-3">
              <div className="dl-t-xs flex flex-wrap items-center justify-between gap-2 text-[var(--dl-text)]">
                <span>{updateStatus.message ?? updateStatus.state}</span>
                {updateStatus.state === 'available' && (
                  <button
                    type="button"
                    onClick={() => getDraftloomAPI().downloadUpdate()}
                    className="dl-r-sm bg-[var(--dl-accent)] px-2.5 py-1 font-medium text-[var(--dl-accent-text)]"
                  >
                    Download update
                  </button>
                )}
                {updateStatus.state === 'downloaded' && (
                  <button
                    type="button"
                    onClick={() => getDraftloomAPI().installUpdate()}
                    className="dl-r-sm bg-[var(--dl-accent)] px-2.5 py-1 font-medium text-[var(--dl-accent-text)]"
                  >
                    Restart & install
                  </button>
                )}
              </div>
              {updateStatus.state === 'downloading' && (
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--dl-bg-surface)]">
                  <div
                    className="h-full bg-[var(--dl-accent)] transition-all"
                    style={{ width: `${Math.min(100, Math.max(0, updateStatus.progress ?? 0))}%` }}
                  />
                </div>
              )}
            </div>
          )}

          <p className="dl-t-xs text-[var(--dl-text-muted)]">
            Publishing tip: upload the `.exe`, `.exe.blockmap`, and `latest.yml` from `release/` to each GitHub Release. Manual fallback: run any newer `.exe` installer directly over the existing install.
          </p>
        </section>

        {/* Local Storage & Backups */}
        <section className="dl-r-lg space-y-4 bg-[var(--dl-bg-surface)] p-6">
          <h2 className="dl-t-base font-semibold text-[var(--dl-text)]">Local storage & backups</h2>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={async () => {
                if (!activeWorkspace) return;
                const res = await getDraftloomAPI().exportBackup({
                  scope: 'workspace',
                  workspaceId: activeWorkspace.id
                });
                if (!res.canceled) {
                  toast({
                    tone: 'success',
                    message: `Backed up ${res.exportedFolders} folder(s) and ${res.exportedFiles} file(s)`
                  });
                }
              }}
              className={outlineBtn}
            >
              <Download className="h-4 w-4" /> Export workspace
            </button>
            <button
              type="button"
              onClick={async () => {
                if (!activeWorkspace) return;
                const res = await getDraftloomAPI().importBackup(activeWorkspace.id, null);
                if (!res.canceled) {
                  await refreshWorkspaceData();
                  toast({
                    tone: 'success',
                    message: `Imported ${res.importedFolders ?? 0} folder(s) and ${res.importedFiles ?? 0} file(s)`
                  });
                }
              }}
              className={outlineBtn}
            >
              <Upload className="h-4 w-4" /> Import backup
            </button>
            <button type="button" onClick={() => getDraftloomAPI().openDataFolder()} className={outlineBtn}>
              <FolderOpen className="h-4 w-4" /> Open data folder
            </button>
            <button type="button" onClick={() => setTourOpen(true)} className={outlineBtn}>
              <Sparkles className="h-4 w-4 text-[var(--dl-accent)]" /> Replay tour
            </button>
          </div>
          {appInfo && (
            <div className="dl-r dl-t-xs space-y-1 bg-[var(--dl-bg-input)] p-3 font-mono text-[var(--dl-text-muted)]">
              <div className="flex items-center gap-2 text-[var(--dl-text-secondary)]">
                {isOnline ? (
                  <Wifi className="h-3.5 w-3.5 text-[var(--dl-success)]" />
                ) : (
                  <WifiOff className="h-3.5 w-3.5 text-[var(--dl-warn)]" />
                )}
                <span>{isOnline ? 'Online' : 'Offline — local mode active'}</span>
              </div>
              <div className="break-all">DB: {appInfo.dbPath}</div>
              <div>
                Draftloom v{appInfo.version} • Electron {appInfo.electronVersion} • Node {appInfo.nodeVersion}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

const numInput =
  'dl-r dl-t-sm w-full bg-[var(--dl-bg-input)] px-3 py-2 text-[var(--dl-text)] focus:outline-none focus:ring-2 focus:ring-[var(--dl-accent)]';
const outlineBtn =
  'dl-r dl-t-sm flex h-9 items-center gap-2 bg-[var(--dl-bg-input)] px-3 font-medium text-[var(--dl-text)] transition-colors hover:bg-[var(--dl-bg-hover)]';
