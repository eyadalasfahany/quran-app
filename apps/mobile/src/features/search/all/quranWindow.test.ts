import type { WordRecord } from '@/features/reader/data/words';

import { quranWordWindow, WINDOW_AFTER, WINDOW_BEFORE } from './quranWindow';

// Placeholder words: the window is about positions, not the words.
function words(count: number): WordRecord[] {
  return Array.from({ length: count }, (_, index) => ({
    verseId: 1,
    position: index + 1,
    charType: 'word' as const,
    textUthmani: `w${index + 1}`,
    textImlaei: `w${index + 1}`,
  }));
}

describe('quranWordWindow (ADR 0159 §6)', () => {
  it('takes four words before the first match and six after, and cuts both ends', () => {
    const window = quranWordWindow(words(30), [10]);
    expect(window.words.map((word) => word.position)).toEqual([6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
    expect(window.highlightedPositions).toEqual([10]);
    expect(window.cutBefore).toBe(true);
    expect(window.cutAfter).toBe(true);
    expect(WINDOW_BEFORE).toBe(4);
    expect(WINDOW_AFTER).toBe(6);
  });

  it('starts at the verse start without a cut before it', () => {
    const window = quranWordWindow(words(30), [2]);
    expect(window.words[0]?.position).toBe(1);
    expect(window.cutBefore).toBe(false);
    expect(window.cutAfter).toBe(true);
  });

  it('shows a short verse whole, with no cut', () => {
    const window = quranWordWindow(words(5), [3]);
    expect(window.words).toHaveLength(5);
    expect(window.cutBefore).toBe(false);
    expect(window.cutAfter).toBe(false);
  });

  it('drops the ayah-end marks and keeps only the highlighted words that are in the window', () => {
    const verse: WordRecord[] = [...words(3), { ...words(1)[0]!, position: 4, charType: 'end' }, ...words(2).map((word) => ({ ...word, position: word.position + 4 }))];
    const window = quranWordWindow(verse, [2, 99]);
    expect(window.words.some((word) => word.charType === 'end')).toBe(false);
    expect(window.highlightedPositions).toEqual([2]);
  });

  it('starts at the first word when nothing is highlighted', () => {
    const window = quranWordWindow(words(30), []);
    expect(window.words[0]?.position).toBe(1);
    expect(window.highlightedPositions).toEqual([]);
  });
});
