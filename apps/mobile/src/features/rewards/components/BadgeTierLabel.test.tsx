import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';
import { themes } from '@/core/theme';

import { badgeTierColors, type BadgeTierName } from '@quran/design-tokens';

import { BadgeTierLabel } from './BadgeTierLabel';

// WCAG relative luminance and contrast ratio, computed from the hex values the pill is drawn with.
function channel(hex: string, start: number): number {
  const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  return 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);
}

export function contrast(a: string, b: string): number {
  const lighter = Math.max(luminance(a), luminance(b));
  const darker = Math.min(luminance(a), luminance(b));
  return (lighter + 0.05) / (darker + 0.05);
}

const tiers: BadgeTierName[] = ['bronze', 'silver', 'gold', 'platinum'];

describe('BadgeTierLabel', () => {
  it('shows its label in the tier ink on the card surface', async () => {
    const view = await renderUi(<BadgeTierLabel label="ذهبي" tier="gold" />);
    const ink = badgeTierColors.light.gold.ink;

    expect(flatStyle(view.getByText('ذهبي').props.style).color).toBe(ink);
    expect(view.getByText('ذهبي')).toBeTruthy();
  });

  it.each(['light', 'dark'] as const)('keeps every tier ink at least 4.5:1 on the card in %s', (mode) => {
    const card = themes[mode].colors.surfaceRaised;
    const ratios = tiers.map((tier) => contrast(badgeTierColors[mode][tier].ink, card));

    ratios.forEach((ratio) => expect(ratio).toBeGreaterThanOrEqual(4.5));
  });

  it('pins the computed ratios, so a token change shows up here', () => {
    const light = themes.light.colors.surfaceRaised;
    const dark = themes.dark.colors.surfaceRaised;

    expect(contrast(badgeTierColors.light.bronze.ink, light).toFixed(2)).toBe('7.65');
    expect(contrast(badgeTierColors.light.silver.ink, light).toFixed(2)).toBe('6.30');
    expect(contrast(badgeTierColors.light.gold.ink, light).toFixed(2)).toBe('5.83');
    expect(contrast(badgeTierColors.light.platinum.ink, light).toFixed(2)).toBe('6.16');
    expect(contrast(badgeTierColors.dark.bronze.ink, dark).toFixed(2)).toBe('7.52');
    expect(contrast(badgeTierColors.dark.silver.ink, dark).toFixed(2)).toBe('12.36');
    expect(contrast(badgeTierColors.dark.gold.ink, dark).toFixed(2)).toBe('10.89');
    expect(contrast(badgeTierColors.dark.platinum.ink, dark).toFixed(2)).toBe('10.77');
  });

  it.each(locales)('renders under %s', async (locale) => {
    const view = await renderUi(<BadgeTierLabel label="بلاتيني" tier="platinum" />, { locale });
    expect(view.getByText('بلاتيني')).toBeTruthy();
  });

  it('takes its colours from the tokens, with no raw hex in the component', () => {
    expect(featureComponentLiterals('features/rewards/components/BadgeTierLabel.tsx')).toEqual([]);
  });
});
