import type { DuaSearchHit } from './search';
import { duaHitView } from './search-hit';

const reference = (ref: { surah: number; verseFrom: number; verseTo: number }) => `FIXTURE ref ${ref.surah}:${ref.verseFrom}`;

describe('duaHitView', () => {
  it('shows a Quranic hit by its reference only, and opens its detail', () => {
    const hit: DuaSearchHit = { kind: 'quran', key: 'quran:q1', duaKey: 'quran:1:1', categoryId: 'quran', surah: 1, verseFrom: 1, verseTo: 1 };

    expect(duaHitView(hit, reference, 'FIXTURE fallback')).toEqual({
      preview: 'FIXTURE ref 1:1',
      highlight: null,
      categoryId: 'quran',
      href: '/duas/quran/quran%3A1%3A1',
    });
  });

  it('falls back to the Quran name when no reference label is known', () => {
    const hit: DuaSearchHit = { kind: 'quran', key: 'quran:q1', duaKey: 'quran:1:1', categoryId: 'quran', surah: 1, verseFrom: 1, verseTo: 1 };

    expect(duaHitView(hit, () => null, 'FIXTURE fallback').preview).toBe('FIXTURE fallback');
  });

  it('opens a HadeethEnc hit and a Duas v2 hit at their own detail, with their text window', () => {
    const highlight = { start: 0, end: 3 };
    const hadith: DuaSearchHit = { kind: 'hadith', key: 'hadith:h1', duaKey: 'hadeethenc:1', categoryId: null, preview: 'FIXTURE a', highlight };
    const sourced: DuaSearchHit = { kind: 'sourced', key: 'sourced:s1', duaKey: 'masnun:fixture-1', categoryId: 'masnun:20', preview: 'FIXTURE b', highlight: null };

    expect(duaHitView(hadith, reference, '')).toMatchObject({ preview: 'FIXTURE a', highlight, href: '/duas/hadith/hadeethenc%3A1' });
    expect(duaHitView(sourced, reference, '')).toMatchObject({ categoryId: 'masnun:20', href: '/duas/sourced/masnun%3Afixture-1' });
  });
});
