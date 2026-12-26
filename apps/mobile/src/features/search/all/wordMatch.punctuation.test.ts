import { normalizeWithMap, queryWords } from './normalizedText';
import { findWord } from './wordMatch';

describe('findWord, word starts', () => {
  it.each(['(عرفات)', '«عرفات»', 'قال:"بعرفات', 'منى،وعرفات'])('finds the word behind punctuation in %s', (text) => {
    expect(findWord(normalizeWithMap(text), 'عرفات')).not.toBeNull();
  });

  it('does not find a word in the middle of another', () => {
    expect(findWord(normalizeWithMap('معارف'), 'ارف')).toBeNull();
  });

  it('finds «للحج» and «والحج» for «الحج»', () => {
    expect(findWord(normalizeWithMap('متمتعًا للحج'), 'الحج')).not.toBeNull();
    expect(findWord(normalizeWithMap('العمرة والحج'), 'الحج')).not.toBeNull();
  });

  it('drops punctuation from the query', () => {
    expect(queryWords('ما حكم عرفات؟')).toEqual(['ما', 'حكم', 'عرفات']);
  });
});
