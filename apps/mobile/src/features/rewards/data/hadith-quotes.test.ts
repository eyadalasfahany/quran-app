import { APPROVED_HADITH } from './badge-text';
import { approvedQuote, QUOTED_HADITH_KEYS } from './hadith-quotes';

const REF = APPROVED_HADITH.streakReading;

/** The quote itself, read back through a text that is known to hold it. */
function quoteOf(): string {
  const source = jest.requireActual<{ approvedQuote: typeof approvedQuote }>('./hadith-quotes');
  const all = { includes: () => true } as unknown as string;
  return source.approvedQuote(REF, all) ?? '';
}

describe('approvedQuote', () => {
  it('has a quote for every approved hadith and for no other', () => {
    const approved = Object.values(APPROVED_HADITH).map((ref) => `${ref.collection}:${ref.number}`);
    expect([...QUOTED_HADITH_KEYS].sort()).toEqual([...approved].sort());
  });

  it('returns the quote without the narrators when the text holds it exactly', () => {
    const quote = quoteOf();
    expect(quote.length).toBeGreaterThan(10);
    expect(approvedQuote(REF, `FIXTURE narrators "${quote}" FIXTURE end`)).toBe(quote);
  });

  it('returns nothing when the text differs by one letter or mark, or is missing', () => {
    const quote = quoteOf();
    expect(approvedQuote(REF, quote.slice(1))).toBeNull();
    expect(approvedQuote(REF, quote.replace(/[\u064b-\u0652]/, ''))).toBeNull();
    expect(approvedQuote(REF, null)).toBeNull();
  });

  it('returns nothing for a hadith that was not approved', () => {
    expect(approvedQuote({ collection: 'bukhari', number: 999999 }, 'FIXTURE')).toBeNull();
  });
});
