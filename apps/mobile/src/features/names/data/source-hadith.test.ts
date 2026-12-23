import { namesSourceHadith } from './source-hadith';

describe('namesSourceHadith', () => {
  it('maps the Tirmidhi list to hadith 3507 and nothing else', () => {
    expect(namesSourceHadith('tirmidhi')).toEqual({ collection: 'tirmidhi', hadithNumber: '3507' });
    expect(namesSourceHadith('other')).toBeUndefined();
    expect(namesSourceHadith(undefined)).toBeUndefined();
  });
});
