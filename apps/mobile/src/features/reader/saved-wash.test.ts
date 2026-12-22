import type { HighlightColor } from '@/shared/ui';

import { withSavedWash } from './saved-wash';

describe('withSavedWash', () => {
  it('returns the same map object when there are no saved ayahs (none)', () => {
    const highlights = new Map<number, HighlightColor>([[1, 'blue']]);

    expect(withSavedWash(highlights, [])).toBe(highlights);
  });

  it('washes one saved ayah with no colour of its own (one)', () => {
    const highlights = new Map<number, HighlightColor>([[1, 'blue']]);

    const drawn = withSavedWash(highlights, [7]);

    expect(drawn.get(7)).toBe('green');
    expect(drawn.get(1)).toBe('blue');
    expect(drawn.size).toBe(2);
  });

  it('washes every saved ayah with no colour of its own (several)', () => {
    const highlights = new Map<number, HighlightColor>([[1, 'blue']]);

    const drawn = withSavedWash(highlights, [7, 255, 2]);

    expect(drawn.get(7)).toBe('green');
    expect(drawn.get(255)).toBe('green');
    expect(drawn.get(2)).toBe('green');
    expect(drawn.get(1)).toBe('blue');
    expect(drawn.size).toBe(4);
  });

  it('keeps a saved ayah own colour over the green wash, and washes the others (ADR 0073, decision 5)', () => {
    const highlights = new Map<number, HighlightColor>([
      [1, 'blue'],
      [7, 'rose'],
    ]);

    const drawn = withSavedWash(highlights, [7, 255]);

    expect(drawn.get(7)).toBe('rose');
    expect(drawn.get(255)).toBe('green');
    expect(drawn.get(1)).toBe('blue');
  });

  it('returns the same map object when every saved ayah already has a colour', () => {
    const highlights = new Map<number, HighlightColor>([
      [7, 'rose'],
      [255, 'gold'],
    ]);

    expect(withSavedWash(highlights, [7, 255])).toBe(highlights);
  });

  it('returns the same map object when the saved ayah is already green', () => {
    const highlights = new Map<number, HighlightColor>([[7, 'green']]);

    expect(withSavedWash(highlights, [7])).toBe(highlights);
  });

  it('does not mutate the input map', () => {
    const highlights = new Map<number, HighlightColor>([
      [1, 'blue'],
      [7, 'rose'],
    ]);

    withSavedWash(highlights, [7, 255]);

    expect(highlights.get(7)).toBe('rose');
    expect(highlights.has(255)).toBe(false);
    expect(highlights.size).toBe(2);
  });
});
