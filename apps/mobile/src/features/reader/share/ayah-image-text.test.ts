import { ayahImageParts, ayahImageText } from './ayah-image-text';

// Real Uthmani text with diacritics and a waqf sign (U+06D6). The test only reads it; the app never changes it.
const first = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';
const second = 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ ۖ';
const third = 'ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';
const spaced = ' مَٰلِكِ يَوْمِ ٱلدِّينِ ';

describe('ayahImageText', () => {
  it('returns one ayah with its Arabic-digit number', () => {
    expect(ayahImageText([{ verseNumber: 2, textUthmani: first }])).toBe(`${first} ﴿٢﴾`);
  });

  it('joins three ayat with exactly one space between them', () => {
    const text = ayahImageText([
      { verseNumber: 1, textUthmani: first },
      { verseNumber: 2, textUthmani: second },
      { verseNumber: 13, textUthmani: third },
    ]);
    expect(text).toBe(`${first} ﴿١﴾ ${second} ﴿٢﴾ ${third} ﴿١٣﴾`);
    expect(text).not.toMatch(/ {2}/);
  });

  it('keeps every input string byte for byte, including its leading and trailing spaces', () => {
    const text = ayahImageText([{ verseNumber: 4, textUthmani: spaced }]);
    expect(text).toBe(`${spaced} ﴿٤﴾`);
    expect(text.startsWith(spaced)).toBe(true);
  });

  it('returns an empty string for an empty list', () => {
    expect(ayahImageText([])).toBe('');
  });
});

describe('ayahImageParts', () => {
  it('gives each ayah as stored and its marker in Arabic digits', () => {
    expect(
      ayahImageParts([
        { verseNumber: 1, textUthmani: first },
        { verseNumber: 13, textUthmani: third },
      ]),
    ).toEqual([
      { text: first, marker: '﴿١﴾' },
      { text: third, marker: '﴿١٣﴾' },
    ]);
  });

  it('keeps the text of each part byte for byte, spaces included', () => {
    const [part] = ayahImageParts([{ verseNumber: 4, textUthmani: spaced }]);
    expect(part?.text).toBe(spaced);
  });

  it('joined with one space, equals ayahImageText byte for byte', () => {
    const verses = [
      { verseNumber: 1, textUthmani: first },
      { verseNumber: 2, textUthmani: second },
      { verseNumber: 13, textUthmani: third },
    ];
    const joined = ayahImageParts(verses)
      .map((p) => `${p.text} ${p.marker}`)
      .join(' ');
    expect(joined).toBe(ayahImageText(verses));
  });

  it('returns an empty list for no verses', () => {
    expect(ayahImageParts([])).toEqual([]);
  });
});
