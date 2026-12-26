import { normalizeWithMap, queryWords } from './normalizedText';
import type { GuideIndex, IndexedGuideEntry } from './guideIndex';
import { searchGuides } from './guideSearch';
import { wordForms } from '../wordForms';

// Placeholder texts only: these tests check the search, not the booklets' words.
function entry(title: string, text: string, kind: IndexedGuideEntry['kind'] = 'step', href = '/worship-guide/hajj'): IndexedGuideEntry {
  return { kind, title, subtitle: 'عنوان فرعي', text, href, titleForm: normalizeWithMap(title), textForm: normalizeWithMap(text) };
}

const index: GuideIndex = {
  entries: [
    entry('نص أول', 'مرّ الحج بعرفات في اليوم التاسع', 'step', '/worship-guide/hajj?step=arafah'),
    entry('الطواف', 'يبدأ من الحجر الأسود', 'question', '/worship-guide/umrah?question=tawaf'),
    entry('نص ثالث', 'ركعتان للطواف بعد السعي', 'chapter', '/worship-guide/book/tahqiq/3'),
    entry('نص رابع', 'لا شيء هنا', 'book', '/worship-guide/book/manhaj'),
    entry('عرفات', '', 'prayerStep', '/prayer-guide?part=salah&step=x'),
  ],
};

const tokensOf = (query: string) => query.split(' ');

describe('searchGuides', () => {
  it('finds «بعرفات» from «عرفات», and «والطواف» and «للطواف» from «الطواف» (ADR 0159 §3)', () => {
    // The prayer step titled «عرفات» is a title match, so it comes before the text match.
    const hits = searchGuides(index, ['عرفات'], 10);
    expect(hits.map((hit) => hit.href)).toEqual(['/prayer-guide?part=salah&step=x', '/worship-guide/hajj?step=arafah']);

    const tawaf = searchGuides(index, ['الطواف'], 10);
    expect(tawaf.map((hit) => hit.kind)).toEqual(['question', 'chapter']);
  });

  it('finds «الحج» from «حج», through the definite article', () => {
    const hits = searchGuides(index, ['حج'], 10);
    expect(hits.map((hit) => hit.href)).toContain('/worship-guide/hajj?step=arafah');
  });

  it('puts title matches first, then text matches, each in guide order', () => {
    const hits = searchGuides(index, ['طواف'], 10);
    expect(hits.map((hit) => [hit.inTitle, hit.kind])).toEqual([
      [true, 'question'],
      [false, 'chapter'],
    ]);
  });

  it('requires every word of the query to match', () => {
    expect(searchGuides(index, tokensOf('عرفات الطواف'), 10)).toEqual([]);
    expect(searchGuides(index, ['عرفات', 'التاسع'], 10).map((hit) => hit.kind)).toEqual(['step']);
  });

  it('matches a word only at its start, not inside another word', () => {
    expect(searchGuides(index, ['فات'], 10)).toEqual([]);
  });

  it('cuts the snippet from the original text, and highlights the matched word inside it', () => {
    const [hit] = searchGuides(index, ['التاسع'], 10);
    expect(hit).toBeDefined();
    const original = 'مرّ الحج بعرفات في اليوم التاسع';
    expect(hit?.snippet.text).toBe(original);
    const range = hit?.snippet.highlight;
    expect(range).not.toBeNull();
    expect(hit?.snippet.text.slice(range?.start, range?.end)).toBe('التاسع');
  });

  it('gives the title as the snippet of a title match, with the title highlighted', () => {
    const [hit] = searchGuides(index, ['الطواف'], 1);
    expect(hit?.snippet.text).toBe('الطواف');
    expect(hit?.snippet.highlight).toEqual({ start: 0, end: 'الطواف'.length });
  });

  it('keeps the subtitle and the href of the entry', () => {
    const [hit] = searchGuides(index, ['التاسع'], 1);
    expect(hit).toMatchObject({ subtitle: 'عنوان فرعي', href: '/worship-guide/hajj?step=arafah', inTitle: false });
  });

  it('returns nothing for no tokens, a zero limit, or a token nothing has', () => {
    expect(searchGuides(index, [], 10)).toEqual([]);
    expect(searchGuides(index, ['عرفات'], 0)).toEqual([]);
    expect(searchGuides(index, ['زيتون'], 10)).toEqual([]);
  });

  it('keeps the limit', () => {
    expect(searchGuides(index, ['عرفات'], 1)).toHaveLength(1);
  });

  it('matches Latin words in lower case', () => {
    const latin: GuideIndex = { entries: [entry('Hajj guide', 'Umrah rules')] };
    expect(searchGuides(latin, ['hajj'], 5)).toHaveLength(1);
    expect(searchGuides(latin, ['umrah'], 5)).toHaveLength(1);
  });

  it('uses the word forms the rest of the search uses', () => {
    expect(wordForms('عرفات')).toContain('بعرفات');
  });
});

describe('the snippet of a question', () => {
  it('is cut around the longest query word, not the first short one', () => {
    const only: GuideIndex = { entries: [entry('عنوان', 'ما بعد ذلك كلام طويل يمتد كثيرا قبل أن يصل إلى ذكر العمرة هنا')] };
    const [hit] = searchGuides(only, queryWords('ما العمرة'), 5);
    expect(hit?.snippet.text.slice(hit.snippet.highlight?.start, hit.snippet.highlight?.end)).toBe('العمرة');
  });

  it('gives a chapter indexed in pieces one row', () => {
    const href = '/worship-guide/book/tahqiq/3';
    const pieces: GuideIndex = { entries: [entry('عنوان', 'العمرة أولا', 'chapter', href), entry('عنوان', 'العمرة ثانيا', 'chapter', href)] };
    expect(searchGuides(pieces, queryWords('العمرة'), 5)).toHaveLength(1);
  });
});
