import { shareCardPalettes } from '@quran/design-tokens';

import { paletteBackground, PREVIEW_SHADOW, SWATCH_HAIRLINE, SWATCH_RING } from './share-style';

describe('share style', () => {
  it('draws a one-colour palette as a plain background', () => {
    expect(paletteBackground(shareCardPalettes.white)).toEqual({ backgroundColor: '#fffdf8' });
  });

  it('draws the peach palette as a 160 degree gradient from its first colour, stops at 0 and 100', () => {
    expect(paletteBackground(shareCardPalettes.peach)).toEqual({
      backgroundColor: '#f4c3a4',
      backgroundImage: 'linear-gradient(160deg, #f4c3a4 0%, #e08f69 100%)',
    });
  });

  it('draws the green palette with the player card angle and stops, 138 degrees from 0% to 71%', () => {
    expect(paletteBackground(shareCardPalettes.green)).toEqual({
      backgroundColor: '#2c6a57',
      backgroundImage: 'linear-gradient(138deg, #2c6a57 0%, #112c25 71%)',
    });
  });

  it('keeps the frame values for the swatch hairline, the ring and the preview shadow', () => {
    expect(SWATCH_HAIRLINE).toBe('rgba(19, 35, 31, 0.14)');
    expect(SWATCH_RING).toBe('#a07c33');
    expect(PREVIEW_SHADOW).toBe('0 20px 40px -12px rgba(19, 35, 31, 0.32)');
  });
});
