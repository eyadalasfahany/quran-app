import { themes } from '@/core/theme';

import { v2ToneColors, type V2Tone } from './v2-tone';
import { spokenComma } from './v2-tone';

const colors = themes.light.colors;

describe('v2ToneColors', () => {
  it.each([
    ['gold', colors.tileGold, colors.tileGoldInk],
    ['green', colors.tileGreen, colors.tileGreenInk],
    ['blue', colors.tileBlue, colors.tileBlueInk],
    ['rose', colors.tileRose, colors.tileRoseInk],
    ['neutral', colors.tileNeutral, colors.tileNeutralInk],
  ] as const)('maps the %s tone to its tile and ink', (tone: V2Tone, tile, ink) => {
    expect(v2ToneColors(colors, tone)).toEqual({ tile, ink });
  });
});

describe('spokenComma', () => {
  it('uses the Arabic comma in Arabic and a Latin comma otherwise', () => {
    expect(spokenComma('ar')).toBe('، ');
    expect(spokenComma('en')).toBe(', ');
  });
});
