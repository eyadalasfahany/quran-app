import { parseQuery } from './parseQuery';

describe('parseQuery', () => {
  it.each([
    ['٥', 5],
    ['5', 5],
    ['200', 200],
    ['114', 114],
  ])('reads %s as the number %i', (raw, n) => {
    expect(parseQuery(raw)).toEqual({ kind: 'number', n });
  });

  it.each([
    ['جزء ٥', 'juz', 5],
    ['الجزء 5', 'juz', 5],
    ['الجزء٥', 'juz', 5],
    ['حزب ١٠', 'hizb', 10],
    ['الربع ٣', 'rub', 3],
    ['ربع ٣', 'rub', 3],
    ['سورة ٥', 'surah', 5],
    ['آية ٥', 'ayah', 5],
    ['الآية ٥', 'ayah', 5],
    ['juz 5', 'juz', 5],
    ['Juz 5', 'juz', 5],
    ['hizb 5', 'hizb', 5],
    ['RUB 5', 'rub', 5],
    ['surah 5', 'surah', 5],
    ['ayah 5', 'ayah', 5],
  ] as const)('reads %s as a %s place, number %i', (raw, place, n) => {
    expect(parseQuery(raw)).toEqual({ kind: 'place', place, n });
  });

  it.each(['0', '1000', 'جزء ٠', 'جزء', 'كتاب 5', 'juz', 'الحمد لله', 'جزء الحمد'])(
    'keeps %s as a text search',
    (raw) => {
      expect(parseQuery(raw).kind).toBe('text');
    },
  );

  it('keeps a verse key as a verse, not a number', () => {
    expect(parseQuery('2:255')).toEqual({ kind: 'verse', verseKey: '2:255' });
    expect(parseQuery('٢:٢٥٥')).toEqual({ kind: 'verse', verseKey: '2:255' });
  });

  it('returns empty for a blank query', () => {
    expect(parseQuery('   ')).toEqual({ kind: 'empty' });
  });
});
