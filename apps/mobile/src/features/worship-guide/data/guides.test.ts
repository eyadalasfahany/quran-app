import { parseWorshipGuide, WORSHIP_GUIDES } from './guides';

describe('worship guides', () => {
  it('lists the three guides: hajj, umrah and siyam', () => {
    expect(WORSHIP_GUIDES).toEqual(['hajj', 'umrah', 'siyam']);
  });

  it.each(['hajj', 'umrah', 'siyam'])('parses %s', (guide) => {
    expect(parseWorshipGuide(guide)).toBe(guide);
  });

  it('takes the first element of an array param', () => {
    expect(parseWorshipGuide(['umrah', 'hajj'])).toBe('umrah');
  });

  it.each([undefined, '', 'salah', 'HAJJ', ['salah'], []])('returns null for %p', (value) => {
    expect(parseWorshipGuide(value)).toBeNull();
  });
});
