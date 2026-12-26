import { readSessionSearchScope, rememberSessionSearchScope } from './searchScope';

describe('search scope for the session', () => {
  afterEach(() => {
    rememberSessionSearchScope('all');
  });

  it('starts on the all scope («الكل», ADR 0159)', () => {
    expect(readSessionSearchScope()).toBe('all');
  });

  it('keeps the scope the reader picked, until it is changed', () => {
    rememberSessionSearchScope('azkar');

    expect(readSessionSearchScope()).toBe('azkar');

    rememberSessionSearchScope('quran');

    expect(readSessionSearchScope()).toBe('quran');
  });

  it('keeps the guides scope too', () => {
    rememberSessionSearchScope('guides');

    expect(readSessionSearchScope()).toBe('guides');
  });

  it('keeps the Hadith scope too', () => {
    rememberSessionSearchScope('hadith');

    expect(readSessionSearchScope()).toBe('hadith');
  });

  it('keeps the Duas scope too', () => {
    rememberSessionSearchScope('duas');

    expect(readSessionSearchScope()).toBe('duas');
  });
});
