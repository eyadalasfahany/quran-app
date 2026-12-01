import { duaHadithShareText, duaHisnShareText, duaMineShareText, duaQuranShareText, duaSourcedShareText } from './share-text';

const VERSE_1 = 'FIXTURE VERSE 1 — not a dua';
const VERSE_2 = 'FIXTURE VERSE 2 — not a dua';
const SOURCE = 'FIXTURE source — not a dua';

const HADITH = {
  hadeeth: 'FIXTURE text 1 — not a dua',
  attribution: 'FIXTURE attribution — not a dua',
  credit: 'FIXTURE credit · 1',
  url: 'https://example.test/hadith/1',
};

describe('duaQuranShareText', () => {
  it('wraps the verses in ﴿ ﴾, then a blank line and the source', () => {
    expect(duaQuranShareText([VERSE_1], SOURCE)).toBe(`﴿${VERSE_1}﴾\n\n${SOURCE}`);
  });

  it('joins several verses with one space and nothing else', () => {
    expect(duaQuranShareText([VERSE_1, VERSE_2], SOURCE)).toBe(`﴿${VERSE_1} ${VERSE_2}﴾\n\n${SOURCE}`);
  });
});

describe('duaHadithShareText', () => {
  it('is the text, a blank line, then attribution, credit and url on their own lines', () => {
    expect(duaHadithShareText(HADITH)).toBe(
      `${HADITH.hadeeth}\n\n${HADITH.attribution}\n${HADITH.credit}\n${HADITH.url}`,
    );
  });

  it('skips a blank attribution', () => {
    expect(duaHadithShareText({ ...HADITH, attribution: '   ' })).toBe(`${HADITH.hadeeth}\n\n${HADITH.credit}\n${HADITH.url}`);
  });

  it('keeps the text byte-for-byte', () => {
    const text = `  ${HADITH.hadeeth}  `;
    expect(duaHadithShareText({ ...HADITH, hadeeth: text }).startsWith(`${text}\n\n`)).toBe(true);
  });
});

describe('duaMineShareText', () => {
  it('is the body exactly as written, with nothing appended', () => {
    const body = `  FIXTURE text 1 — not a dua \n second line  `;
    expect(duaMineShareText(body)).toBe(body);
  });
});

describe('duaHisnShareText', () => {
  const TEXT_1 = 'FIXTURE text 1 — not a dua';
  const TEXT_2 = 'FIXTURE text 2 — not a dua';
  const resolve = () => [VERSE_1, VERSE_2];

  it('joins the Arabic segments with one space, with no source line', () => {
    const items = [{ segments: [{ kind: 'text', textAr: TEXT_1 }] }, { segments: [{ kind: 'text', textAr: TEXT_2 }] }];
    expect(duaHisnShareText(items as never, resolve as never)).toBe(`${TEXT_1} ${TEXT_2}`);
  });

  it('wraps a Quran segment in ﴿ ﴾ with its verses joined by one space', () => {
    const items = [{ segments: [{ kind: 'quran', textAr: null }] }];
    expect(duaHisnShareText(items as never, resolve as never)).toBe(`﴿${VERSE_1} ${VERSE_2}﴾`);
  });

  it('leaves out a Quran segment that resolves to no verses', () => {
    const items = [{ segments: [{ kind: 'quran', textAr: null }, { kind: 'text', textAr: TEXT_1 }] }];
    expect(duaHisnShareText(items as never, () => [] as never)).toBe(TEXT_1);
  });
});

describe('duaSourcedShareText', () => {
  it('shares the body alone when there is no source line', () => {
    expect(duaSourcedShareText({ body: 'FIXTURE body 1', sourceLine: null })).toBe('FIXTURE body 1');
  });

  it('adds one blank line and the source line after the body', () => {
    expect(duaSourcedShareText({ body: 'FIXTURE body 1', sourceLine: 'FIXTURE reference 1' })).toBe(
      'FIXTURE body 1\n\nFIXTURE reference 1',
    );
  });

  it('skips a blank source line', () => {
    expect(duaSourcedShareText({ body: 'FIXTURE body 1', sourceLine: '  ' })).toBe('FIXTURE body 1');
  });
});
