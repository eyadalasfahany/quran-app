import { SNIPPET_WORDS, wordSnippet } from './snippet';

const WORDS = Array.from({ length: 30 }, (_, index) => `كلمة${index + 1}`);
const TEXT = WORDS.join(' ');

function at(word: number): { start: number; end: number } {
  const start = WORDS.slice(0, word).join(' ').length + (word > 0 ? 1 : 0);
  return { start, end: start + WORDS[word]!.length };
}

describe('wordSnippet', () => {
  it('shows about eight words either side of the match, with an ellipsis where it is cut', () => {
    const snippet = wordSnippet(TEXT, at(15));
    expect(snippet.text.startsWith('…')).toBe(true);
    expect(snippet.text.endsWith('…')).toBe(true);
    const inner = snippet.text.slice(1, -1).split(' ');
    expect(inner).toHaveLength(SNIPPET_WORDS * 2 + 1);
    expect(inner[SNIPPET_WORDS]).toBe('كلمة16');
  });

  it('moves the highlight with the window, so it names the same word', () => {
    const snippet = wordSnippet(TEXT, at(15));
    expect(snippet.highlight).not.toBeNull();
    expect(snippet.text.slice(snippet.highlight!.start, snippet.highlight!.end)).toBe('كلمة16');
  });

  it('does not add an ellipsis at a true start or end', () => {
    const start = wordSnippet(TEXT, at(2));
    expect(start.text.startsWith('…')).toBe(false);
    const end = wordSnippet(TEXT, at(27));
    expect(end.text.endsWith('…')).toBe(false);
  });

  it('returns a short text whole, and with no match it cuts the text at its start', () => {
    expect(wordSnippet('نص قصير', { start: 0, end: 2 })).toEqual({ text: 'نص قصير', highlight: { start: 0, end: 2 } });
    const noMatch = wordSnippet(TEXT, null);
    expect(noMatch.highlight).toBeNull();
    expect(noMatch.text.endsWith('…')).toBe(true);
  });
});
