import { describe, expect, it } from 'vitest';
import { THEME_PALETTES } from '@/types/theme';
import { getContrastRatio, getReadableOnAccent } from '@/lib/colorContrast';

describe('Theme WCAG AA contrast verification', () => {
  const palettes = Object.values(THEME_PALETTES);

  for (const palette of palettes) {
    it(`${palette.label} meets >= 4.5:1 AA contrast for body & muted text on core surfaces`, () => {
      const surfaces = [
        ['bgApp', palette.tokens.bgApp],
        ['bgSurface', palette.tokens.bgSurface],
        ['bgSidebar', palette.tokens.bgSidebar],
        ['bgInput', palette.tokens.bgInput]
      ] as const;

      const textColors = [
        ['text', palette.tokens.text],
        ['textSecondary', palette.tokens.textSecondary],
        ['textMuted', palette.tokens.textMuted]
      ] as const;

      for (const [sName, bg] of surfaces) {
        for (const [tName, fg] of textColors) {
          const ratio = getContrastRatio(fg, bg);
          expect(
            ratio,
            `${palette.id}: ${tName}(${fg}) on ${sName}(${bg}) = ${ratio.toFixed(2)}:1`
          ).toBeGreaterThanOrEqual(4.5);
        }
      }

      const onAccent = getReadableOnAccent(palette.defaultAccent);
      expect(getContrastRatio(onAccent, palette.defaultAccent)).toBeGreaterThanOrEqual(4.5);
    });
  }
});
