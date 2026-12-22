import { comparisonKey, mergeDhikrs, type DhikrItem } from './dhikr-units';

// Synthetic words, not adhkar.
const text = (unitKey: string, value: string): DhikrItem => ({
  unitKey,
  segments: [{ text: value, surah: null, verseFrom: null, verseTo: null }],
});
const surahs = (unitKey: string, ids: number[]): DhikrItem => ({
  unitKey,
  segments: ids.flatMap((surah) => [
    { text: 'تمهيد', surah: null, verseFrom: null, verseTo: null },
    { text: null, surah, verseFrom: 1, verseTo: 3 },
  ]),
});
const name = (surah: number) => `سورة ${surah}`;

describe('mergeDhikrs', () => {
  it('makes one dhikr of the same words in several sessions, whatever the marks and commas', () => {
    const units = mergeDhikrs([text('b', 'نَصٌّ، تَجْرِيبِيٌّ أوّل'), text('a', 'نَصٌّ تَجْرِيبِيٌّ أوّل'), text('c', 'نص آخر')], name);
    expect(units).toEqual([
      { unitKeys: ['a', 'b'], text: 'نَصٌّ تَجْرِيبِيٌّ أوّل' },
      { unitKeys: ['c'], text: 'نص آخر' },
    ]);
  });

  it('drops a joining «و» only when the same words also stand without it', () => {
    expect(mergeDhikrs([text('a', 'وَنَصٌّ'), text('b', 'نَصٌّ')], name)).toEqual([{ unitKeys: ['a', 'b'], text: 'نَصٌّ' }]);
    expect(mergeDhikrs([text('a', 'وَرَقٌ'), text('b', 'نَصٌّ')], name)).toHaveLength(2);
  });

  it('names a recitation by its surahs and merges the same recitation', () => {
    expect(mergeDhikrs([surahs('a', [1, 2]), surahs('b', [1, 2]), surahs('c', [1])], name)).toEqual([
      { unitKeys: ['a', 'b'], text: 'سورة 1، سورة 2' },
      { unitKeys: ['c'], text: 'سورة 1' },
    ]);
  });

  it('never changes the words it shows, and keeps one key per unit', () => {
    const shown = 'نَصٌّ،  تَجْرِيبِيٌّ';
    expect(mergeDhikrs([text('a', shown), text('a', shown)], name)).toEqual([{ unitKeys: ['a'], text: shown }]);
    expect(comparisonKey(shown)).toBe('نص تجريبي');
  });
});
