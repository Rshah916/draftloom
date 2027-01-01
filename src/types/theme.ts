import { z } from 'zod';

export const ThemePresetIdSchema = z.enum([
  'light',
  'dark',
  'midnight',
  'warm',
  'high-contrast',
  'system'
]);
export type ThemePresetId = z.infer<typeof ThemePresetIdSchema>;

export const DensitySchema = z.enum(['compact', 'comfortable']);
export type Density = z.infer<typeof DensitySchema>;

export const ToolbarAccentIdSchema = z.enum(['pink', 'blue', 'emerald']);
export type ToolbarAccentId = z.infer<typeof ToolbarAccentIdSchema>;

export const ThemeConfigSchema = z.object({
  preset: ThemePresetIdSchema.default('dark'),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#3B82F6'),
  toolbarAccent: ToolbarAccentIdSchema.default('pink'),
  density: DensitySchema.default('comfortable'),
  cornerRadius: z.number().int().min(0).max(16).default(8),
  fontSizeScale: z.enum(['compact', 'default', 'large']).default('default')
});
export type ThemeConfig = z.infer<typeof ThemeConfigSchema>;

export const ThemeExportFileSchema = z.object({
  format: z.literal('draftloom-theme'),
  version: z.literal(1),
  name: z.string().min(1).max(80),
  theme: ThemeConfigSchema
});
export type ThemeExportFile = z.infer<typeof ThemeExportFileSchema>;

export const DEFAULT_THEME_CONFIG: ThemeConfig = {
  preset: 'dark',
  accentColor: '#5B93FF',
  toolbarAccent: 'pink',
  density: 'comfortable',
  cornerRadius: 6,
  fontSizeScale: 'default'
};

export interface ToolbarAccentSpec {
  id: ToolbarAccentId;
  label: string;
  gradient: string;
  glow: string;
  iconColor: string;
  hoverTint: string;
  swatch: string;
}

export const TOOLBAR_ACCENTS: Record<ToolbarAccentId, ToolbarAccentSpec> = {
  pink: {
    id: 'pink',
    label: 'Pink',
    gradient: 'radial-gradient(circle at 50% 34%, #FF96EA 0%, #FF3BAE 56%, #DF0078 100%)',
    glow: '0 0 18px rgba(255, 59, 174, 0.56), 0 4px 14px rgba(223, 0, 120, 0.36)',
    iconColor: '#1B0612',
    hoverTint: '#FF70CB',
    swatch: '#FF3BAE'
  },
  blue: {
    id: 'blue',
    label: 'Blue',
    gradient: 'radial-gradient(circle at 50% 34%, #60A5FA 0%, #2563EB 58%, #1D4ED8 100%)',
    glow: '0 0 18px rgba(59, 130, 246, 0.56), 0 4px 14px rgba(29, 78, 216, 0.38)',
    iconColor: '#FFFFFF',
    hoverTint: '#60A5FA',
    swatch: '#2563EB'
  },
  emerald: {
    id: 'emerald',
    label: 'Emerald',
    gradient: 'radial-gradient(circle at 50% 34%, #6EE7B7 0%, #10B981 56%, #047857 100%)',
    glow: '0 0 18px rgba(16, 185, 129, 0.52), 0 4px 14px rgba(4, 120, 87, 0.36)',
    iconColor: '#031A12',
    hoverTint: '#34D399',
    swatch: '#10B981'
  }
};

export interface ThemePalette {
  id: Exclude<ThemePresetId, 'system'>;
  label: string;
  description: string;
  isDark: boolean;
  defaultAccent: string;
  tokens: {
    bgApp: string;
    bgSurface: string;
    bgSidebar: string;
    bgTopbar: string;
    bgTabstrip: string;
    bgHover: string;
    bgElevated: string;
    bgInput: string;
    bgChip: string;
    border: string;
    borderStrong: string;
    text: string;
    textSecondary: string;
    textMuted: string;
    danger: string;
    dangerSoft: string;
    success: string;
    warn: string;
    canvasBlankBg: string;
    canvasGridDot: string;
  };
}

/**
 * All palettes are designed to satisfy WCAG AA (>= 4.5:1 contrast for normal text
 * across bgApp, bgSurface, bgSidebar, and bgInput).
 */
export const THEME_PALETTES: Record<Exclude<ThemePresetId, 'system'>, ThemePalette> = {
  light: {
    id: 'light',
    label: 'Light',
    description: 'Clean studio daylight',
    isDark: false,
    defaultAccent: '#0066CC',
    tokens: {
      bgApp: '#F5F5F7',
      bgSurface: '#FFFFFF',
      bgSidebar: '#FFFFFF',
      bgTopbar: '#FFFFFF',
      bgTabstrip: '#EAEAEF',
      bgHover: 'rgba(0, 0, 0, 0.045)',
      bgElevated: '#FFFFFF',
      bgInput: '#F5F5F7',
      bgChip: '#F0F0F3',
      border: 'rgba(0, 0, 0, 0.08)',
      borderStrong: 'rgba(0, 0, 0, 0.14)',
      text: '#1D1D1F',
      textSecondary: '#636366',
      textMuted: '#636366',
      danger: '#C62828',
      dangerSoft: 'rgba(198, 40, 40, 0.10)',
      success: '#1B7F4B',
      warn: '#9A5B00',
      canvasBlankBg: '#F5F5F7',
      canvasGridDot: 'rgba(0, 0, 0, 0.10)'
    }
  },
  dark: {
    id: 'dark',
    label: 'Dark',
    description: 'Neutral layered obsidian',
    isDark: true,
    defaultAccent: '#0A84FF',
    tokens: {
      bgApp: '#141416',
      bgSurface: '#1C1C1E',
      bgSidebar: '#1C1C1E',
      bgTopbar: '#1C1C1E',
      bgTabstrip: '#101012',
      bgHover: 'rgba(255, 255, 255, 0.07)',
      bgElevated: '#2C2C2E',
      bgInput: '#2C2C2E',
      bgChip: '#2C2C2E',
      border: 'rgba(255, 255, 255, 0.10)',
      borderStrong: 'rgba(255, 255, 255, 0.18)',
      text: '#F5F5F7',
      textSecondary: '#AEAEB2',
      textMuted: '#98989D',
      danger: '#FF6961',
      dangerSoft: 'rgba(255, 105, 97, 0.16)',
      success: '#30D158',
      warn: '#FFD60A',
      canvasBlankBg: '#141416',
      canvasGridDot: 'rgba(255, 255, 255, 0.10)'
    }
  },
  midnight: {
    id: 'midnight',
    label: 'Midnight',
    description: 'Deep navy focus mode',
    isDark: true,
    defaultAccent: '#60A5FA',
    tokens: {
      bgApp: '#080C18',
      bgSurface: '#0F1629',
      bgSidebar: '#0B1120',
      bgTopbar: '#060913',
      bgTabstrip: '#060913',
      bgHover: 'rgba(148, 163, 184, 0.09)',
      bgElevated: '#151E35',
      bgInput: '#162038',
      bgChip: '#152038',
      border: 'rgba(148, 163, 184, 0.10)',
      borderStrong: 'rgba(148, 163, 184, 0.22)',
      text: '#EEF2FF',
      textSecondary: '#C7D2E6',
      textMuted: '#96A6C2',
      danger: '#FB7185',
      dangerSoft: 'rgba(251, 113, 133, 0.14)',
      success: '#34D399',
      warn: '#FBBF24',
      canvasBlankBg: '#121A30',
      canvasGridDot: 'rgba(148, 163, 184, 0.16)'
    }
  },
  warm: {
    id: 'warm',
    label: 'Warm',
    description: 'Soft drafting paper',
    isDark: false,
    defaultAccent: '#C2410C',
    tokens: {
      bgApp: '#F5EFE6',
      bgSurface: '#FDFAF5',
      bgSidebar: '#F2EADE',
      bgTopbar: '#EAE0D2',
      bgTabstrip: '#E4D8C6',
      bgHover: 'rgba(67, 46, 26, 0.06)',
      bgElevated: '#FFFDF9',
      bgInput: '#ECE3D5',
      bgChip: '#EAE0D2',
      border: 'rgba(67, 46, 26, 0.10)',
      borderStrong: 'rgba(67, 46, 26, 0.20)',
      text: '#231A12',
      textSecondary: '#4A3A2B',
      textMuted: '#665240',
      danger: '#B91C1C',
      dangerSoft: 'rgba(185, 28, 28, 0.10)',
      success: '#047857',
      warn: '#9A3412',
      canvasBlankBg: '#EDE5D9',
      canvasGridDot: 'rgba(67, 46, 26, 0.16)'
    }
  },
  'high-contrast': {
    id: 'high-contrast',
    label: 'High contrast',
    description: 'Maximum legibility',
    isDark: true,
    defaultAccent: '#FACC15',
    tokens: {
      bgApp: '#000000',
      bgSurface: '#0A0A0A',
      bgSidebar: '#000000',
      bgTopbar: '#000000',
      bgTabstrip: '#000000',
      bgHover: 'rgba(255, 255, 255, 0.14)',
      bgElevated: '#121212',
      bgInput: '#141414',
      bgChip: '#1A1A1A',
      border: 'rgba(255, 255, 255, 0.35)',
      borderStrong: 'rgba(255, 255, 255, 0.75)',
      text: '#FFFFFF',
      textSecondary: '#F3F4F6',
      textMuted: '#D4D4D8',
      danger: '#FF6B6B',
      dangerSoft: 'rgba(255, 107, 107, 0.22)',
      success: '#4ADE80',
      warn: '#FDE047',
      canvasBlankBg: '#121212',
      canvasGridDot: 'rgba(255, 255, 255, 0.28)'
    }
  }
};

export const ACCENT_SWATCHES: Array<{ label: string; hex: string }> = [
  { label: 'Studio Blue', hex: '#0066CC' },
  { label: 'Bright Blue', hex: '#0A84FF' },
  { label: 'Indigo', hex: '#5E5CE6' },
  { label: 'Teal', hex: '#0D9488' },
  { label: 'Emerald', hex: '#059669' },
  { label: 'Amber', hex: '#D97706' },
  { label: 'Terracotta', hex: '#C2410C' },
  { label: 'Rose', hex: '#DB2777' },
  { label: 'Gold', hex: '#FACC15' }
];

export const FONT_SCALE_PX: Record<ThemeConfig['fontSizeScale'], { xs: number; sm: number; base: number; xl: number }> = {
  compact: { xs: 10.5, sm: 11.5, base: 12.5, xl: 18 },
  default: { xs: 11, sm: 12, base: 13, xl: 20 },
  large: { xs: 12, sm: 13, base: 14, xl: 22 }
};
