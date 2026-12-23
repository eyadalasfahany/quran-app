import type { ColorTokens } from '@quran/design-tokens';

// The five section tones of the Redesign v2 menu (ADR 0116): each is a tile fill and its ink from the Menu tokens.
export type V2Tone = 'gold' | 'green' | 'blue' | 'rose' | 'neutral';

const tokens: Record<V2Tone, { tile: keyof ColorTokens; ink: keyof ColorTokens }> = {
  gold: { tile: 'tileGold', ink: 'tileGoldInk' },
  green: { tile: 'tileGreen', ink: 'tileGreenInk' },
  blue: { tile: 'tileBlue', ink: 'tileBlueInk' },
  rose: { tile: 'tileRose', ink: 'tileRoseInk' },
  neutral: { tile: 'tileNeutral', ink: 'tileNeutralInk' },
};

export function v2ToneColors(colors: ColorTokens, tone: V2Tone): { tile: string; ink: string } {
  return { tile: colors[tokens[tone].tile], ink: colors[tokens[tone].ink] };
}

/** The comma between parts of a spoken label: the Arabic comma in Arabic, a Latin comma otherwise. */
export function spokenComma(locale: string): string {
  return locale === 'ar' ? '، ' : ', ';
}
