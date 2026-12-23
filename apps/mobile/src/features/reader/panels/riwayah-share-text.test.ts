import { riwayahShareText } from './panel-text';

// FIXTURE placeholders, not Quran text. The copied and shared riwayah text is the stored text (it already ends in its own
// mark), then the reference line; nothing is added between them but the line break (ADR 0100).
describe('riwayahShareText', () => {
  it('joins the riwayah text and the reference line with one line break and alters nothing', () => {
    expect(riwayahShareText('FIXTURE text 1 ﴿FIXTURE﴾', 'FIXTURE reference · الرواية: ورش عن نافع')).toBe(
      'FIXTURE text 1 ﴿FIXTURE﴾\nFIXTURE reference · الرواية: ورش عن نافع',
    );
  });

  it('keeps a text that ends in a no-break space or a mark exactly as stored', () => {
    expect(riwayahShareText('FIXTURE\u00a0', 'FIXTURE reference')).toBe('FIXTURE\u00a0\nFIXTURE reference');
  });
});
