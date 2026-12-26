import type { WordRecord } from '@/features/reader/data/words';

import { matchedWordPositions } from './highlight';

function word(position: number, textImlaei: string, charType: WordRecord['charType'] = 'word'): WordRecord {
  return { verseId: 1, position, charType, textUthmani: textImlaei, textImlaei };
}

describe('matchedWordPositions (ADR 0159 §3)', () => {
  const words = [word(1, 'سمعت'), word(2, 'بعرفات'), word(3, 'والطواف'), word(4, 'الحج'), word(5, 'للطواف'), word(6, 'عرفات', 'end')];

  it('highlights a word that starts with any form of the token', () => {
    expect(matchedWordPositions(words, ['عرفات'])).toEqual([2]);
    expect(matchedWordPositions(words, ['الطواف'])).toEqual([3, 5]);
  });

  it('highlights the words of every token and skips end marks', () => {
    expect(matchedWordPositions(words, ['حج', 'سمعت'])).toEqual([1, 4]);
  });

  it('returns nothing without tokens', () => {
    expect(matchedWordPositions(words, [])).toEqual([]);
  });
});
