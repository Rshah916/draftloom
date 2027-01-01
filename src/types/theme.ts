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

export const ThemeConfigSchema = z.object({
  preset: ThemePresetIdSchema.default('dark'),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#3B82F6'),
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
  density: 'comfortable',
  cornerRadius: 6,
  fontSizeScale: 'default'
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
    defaultAccent: '#2563EB',
    tokens: {
      bgApp: '#F5F6F8',
      bgSurface: '#FFFFFF',
      bgSidebar: '#F9FAFB',
      bgTopbar: '#ECEEF2',
      bgHover: 'rgba(15, 23, 42, 0.05)',
      bgElevated: '#FFFFFF',
      bgInput: '#EFF1F5',
      bgChip: '#ECEFF4',
      border: 'rgba(15, 23, 42, 0.08)',
      borderStrong: 'rgba(15, 23, 42, 0.16)',
      text: '#0F172A',
      textSecondary: '#334155',
      textMuted: '#526074',
      danger: '#B91C1C',
      dangerSoft: 'rgba(185, 28, 28, 0.10)',
      success: '#047857',
      warn: '#B45309',
      canvasBlankBg: '#ECEEF2',
      canvasGridDot: 'rgba(15, 23, 42, 0.14)'
    }
  },
  dark: {
    id: 'dark',
    label: 'Dark',
    description: 'Neutral layered obsidian',
    isDark: true,
    defaultAccent: '#5B93FF',
    tokens: {
      bgApp: '#0E1013',
      bgSurface: '#1A1D24',
      bgSidebar: '#16191F',
      bgTopbar: '#13161B',
      bgHover: 'rgba(255, 255, 255, 0.055)',
      bgElevated: '#232730',
      bgInput: '#1F232B',
      bgChip: '#20242C',
      border: 'rgba(255, 255, 255, 0.06)',
      borderStrong: 'rgba(255, 255, 255, 0.14)',
      text: '#EEF2F6',
      textSecondary: '#C2CCD9',
      textMuted: '#8D99AA',
      danger: '#F87171',
      dangerSoft: 'rgba(248, 113, 113, 0.14)',
      success: '#34D399',
      warn: '#FBBF24',
      canvasBlankBg: '#0E1013',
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
  { label: 'Cobalt', hex: '#2563EB' },
  { label: 'Sky', hex: '#5B93FF' },
  { label: 'Violet', hex: '#7C3AED' },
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
