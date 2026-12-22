import { badgeIdParam, streakParam } from './route-params';

describe('badgeIdParam', () => {
  it('keeps an id with a colon whole', () => {
    expect(badgeIdParam('surah:2')).toBe('surah:2');
  });

  it('reads a missing or repeated param as an empty id', () => {
    expect(badgeIdParam(undefined)).toBe('');
    expect(badgeIdParam(['a', 'b'])).toBe('');
  });
});

describe('streakParam', () => {
  it('opens Azkar only for the azkar value', () => {
    expect(streakParam('azkar')).toBe('azkar');
  });

  it('falls back to reading for any other value', () => {
    expect(streakParam('nonsense')).toBe('reading');
    expect(streakParam(undefined)).toBe('reading');
    expect(streakParam(['azkar'])).toBe('reading');
  });
});
