import { FONT_SCALE_PX, THEME_PALETTES, TOOLBAR_ACCENTS, type ThemeConfig, type ThemePalette } from '@/types/theme';
import { adjustHexBrightness, getReadableOnAccent, hexToRgba } from './colorContrast';

export function resolveThemePalette(config: ThemeConfig, systemPrefersDark: boolean): ThemePalette {
  if (config.preset === 'system') {
    return systemPrefersDark ? THEME_PALETTES.dark : THEME_PALETTES.light;
  }
  return THEME_PALETTES[config.preset];
}

export function applyThemeToDocument(config: ThemeConfig, systemPrefersDark: boolean): ThemePalette {
  const palette = resolveThemePalette(config, systemPrefersDark);
  const root = document.documentElement;

  if (palette.isDark) root.classList.add('dark');
  else root.classList.remove('dark');

  root.dataset.theme = palette.id;
  root.dataset.density = config.density;

  const t = palette.tokens;
  const accent = config.accentColor || palette.defaultAccent;
  const accentText = getReadableOnAccent(accent);
  const accentHover = palette.isDark
    ? adjustHexBrightness(accent, 18)
    : adjustHexBrightness(accent, -18);

  const scale = FONT_SCALE_PX[config.fontSizeScale];
  const r = config.cornerRadius;
  const tbAccent = TOOLBAR_ACCENTS[config.toolbarAccent ?? 'pink'] ?? TOOLBAR_ACCENTS.pink;

  const vars: Record<string, string> = {
    '--dl-bg-app': t.bgApp,
    '--dl-bg-surface': t.bgSurface,
    '--dl-bg-sidebar': t.bgSidebar,
    '--dl-bg-topbar': t.bgTopbar,
    '--dl-bg-tabstrip': t.bgTabstrip,
    '--dl-bg-hover': t.bgHover,
    '--dl-bg-active': hexToRgba(accent, palette.isDark ? 0.18 : 0.12),
    '--dl-bg-elevated': t.bgElevated,
    '--dl-bg-input': t.bgInput,
    '--dl-bg-chip': t.bgChip,
    '--dl-border': t.border,
    '--dl-border-strong': t.borderStrong,
    '--dl-text': t.text,
    '--dl-text-secondary': t.textSecondary,
    '--dl-text-muted': t.textMuted,
    '--dl-accent': accent,
    '--dl-accent-hover': accentHover,
    '--dl-accent-soft': hexToRgba(accent, palette.isDark ? 0.18 : 0.12),
    '--dl-accent-text': accentText,
    '--dl-danger': t.danger,
    '--dl-danger-soft': t.dangerSoft,
    '--dl-success': t.success,
    '--dl-warn': t.warn,
    '--dl-canvas-blank-bg': t.canvasBlankBg,
    '--dl-canvas-grid-dot': t.canvasGridDot,
    '--dl-shadow-menu': palette.isDark
      ? '0 4px 16px rgba(0, 0, 0, 0.42)'
      : '0 4px 16px rgba(0, 0, 0, 0.10)',
    '--dl-glass-bg': palette.isDark ? 'rgba(28, 28, 30, 0.72)' : 'rgba(255, 255, 255, 0.72)',
    '--dl-glass-border': palette.isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.08)',
    '--dl-glass-shadow': palette.isDark
      ? '0 4px 16px rgba(0, 0, 0, 0.36)'
      : '0 4px 16px rgba(0, 0, 0, 0.10)',
    '--dl-glass-blur': 'blur(20px) saturate(180%)',
    '--dl-toolbar-accent-grad': tbAccent.gradient,
    '--dl-toolbar-accent-glow': tbAccent.glow,
    '--dl-toolbar-accent-icon': tbAccent.iconColor,
    '--dl-toolbar-accent-tint': tbAccent.hoverTint,
    // Consistent radius system: 6px controls, 10px menus, 16px floating toolbar
    '--dl-radius-sm': `${Math.max(4, r)}px`,
    '--dl-radius': `${Math.max(4, r)}px`,
    '--dl-radius-lg': `${Math.max(6, Math.round(r * 1.66))}px`,
    '--dl-radius-float': '16px',
    // 4/8px spacing grid, 28–32px panel rows
    '--dl-pad-card': config.density === 'compact' ? '8px' : '12px',
    '--dl-pad-page': config.density === 'compact' ? '16px' : '24px',
    '--dl-row-h': config.density === 'compact' ? '28px' : '32px',
    '--dl-gap': config.density === 'compact' ? '8px' : '12px',
    // Strictly Inter 11 / 12 / 13 / 20px type scale
    '--dl-text-xs': `${scale.xs}px`,
    '--dl-text-sm': `${scale.sm}px`,
    '--dl-text-base': `${scale.base}px`,
    '--dl-text-xl': `${scale.xl}px`
  };

  for (const [k, v] of Object.entries(vars)) {
    root.style.setProperty(k, v);
  }
  root.style.colorScheme = palette.isDark ? 'dark' : 'light';

  return palette;
}
