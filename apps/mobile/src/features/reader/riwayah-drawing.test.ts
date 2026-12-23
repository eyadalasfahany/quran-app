import { riwayahGroupText, riwayahRowText, riwayahNumbersLabel } from './riwayah-drawing';
import type { RiwayahGroup } from '@/core/riwayah-text';

// FIXTURE text and marks: placeholders, not Quran. The NBSP is the one a mark starts with in the pack.
const NBSP = '\u00A0';
const group = (ayahs: { number: number; text: string; mark: string }[]): RiwayahGroup => ({
  hafsFirst: 1,
  hafsLast: ayahs.length,
  ayahs: ayahs.map((ayah) => ({ ...ayah, hafsFirst: 1, hafsWords: [] })),
});

describe('riwayahGroupText', () => {
  it('joins an ayah text and its mark with nothing between them, byte for byte', () => {
    const text = riwayahGroupText(group([{ number: 1, text: 'FIXTURE a', mark: `${NBSP}FIXTURE m` }]));
    expect(text).toBe(`FIXTURE a${NBSP}FIXTURE m`);
    expect(text.length).toBe('FIXTURE a'.length + `${NBSP}FIXTURE m`.length);
  });

  it('adds no character when the mark starts with a no-break space', () => {
    const text = riwayahGroupText(group([{ number: 1, text: 'FIXTURE a', mark: `${NBSP}FIXTURE` }]));
    expect(text.indexOf(NBSP)).toBe('FIXTURE a'.length);
    expect(text.split(NBSP)).toHaveLength(2);
  });

  it('joins the ayahs of a group by one ordinary space', () => {
    const text = riwayahGroupText(group([
      { number: 1, text: 'FIXTURE a', mark: 'M1' },
      { number: 2, text: 'FIXTURE b', mark: 'M2' },
    ]));
    expect(text).toBe('FIXTURE aM1 FIXTURE bM2');
  });
});

describe('riwayahNumbersLabel', () => {
  const format = (value: number) => String(value);
  it('draws a contiguous pair as a range with the given en dash', () => {
    expect(riwayahNumbersLabel([253, 254], format, ' and ')).toBe('253\u2013254');
  });
  it('joins a non-contiguous list with the locale joiner', () => {
    expect(riwayahNumbersLabel([1, 3], format, ' and ')).toBe('1 and 3');
    expect(riwayahNumbersLabel([1, 3], format, ' و')).toBe('1 و3');
  });
});

describe('riwayahRowText', () => {
  it('is the ayah alone for one ayah, and keeps every mark for a group', () => {
    expect(riwayahRowText(group([{ number: 1, text: 'FIXTURE a', mark: 'M1' }]))).toBe('FIXTURE a');
    expect(
      riwayahRowText(
        group([
          { number: 1, text: 'FIXTURE a', mark: 'M1' },
          { number: 2, text: 'FIXTURE b', mark: 'M2' },
        ]),
      ),
    ).toBe('FIXTURE aM1 FIXTURE bM2');
  });
});
