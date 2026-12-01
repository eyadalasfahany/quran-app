import { router } from 'expo-router';

import { duasHref, goBackOr } from './routes';

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), canGoBack: jest.fn(), replace: jest.fn() },
}));

describe('duasHref', () => {
  it('builds the fixed routes', () => {
    expect(duasHref.home).toBe('/duas');
    expect(duasHref.favorites).toBe('/duas/favorites');
    expect(duasHref.search).toBe('/duas/search');
    expect(duasHref.mine).toBe('/duas/mine');
    expect(duasHref.quranList).toBe('/duas/quran');
    expect(duasHref.quranDetail('quran:1:1')).toBe('/duas/quran/quran%3A1%3A1');
    expect(duasHref.hadithList).toBe('/duas/hadith');
    expect(duasHref.hadithGroup(42)).toBe('/duas/hadith?group=42');
    expect(duasHref.hadithDetail('hadeethenc:1')).toBe('/duas/hadith/hadeethenc%3A1');
  });

  it('builds the sourced dua routes and the Hisn chapter list with the key URL-encoded', () => {
    expect(duasHref.sourcedDetail('masnun:1')).toBe('/duas/sourced/masnun%3A1');
    expect(duasHref.sourcedHadith('hadeethenc:7')).toBe('/duas/sourced/hadeethenc%3A7/hadith');
  });

  it('builds a category route with the id URL-encoded', () => {
    expect(duasHref.category('quran')).toBe('/duas/category/quran');
    expect(duasHref.category('hadeethenc:12')).toBe('/duas/category/hadeethenc%3A12');
    expect(duasHref.category('hisn:browse-a')).toBe('/duas/category/hisn%3Abrowse-a');
  });

  it('builds a category item route from the id and the 0-based position', () => {
    expect(duasHref.categoryItem('quran', 0)).toBe('/duas/category/quran/0');
    expect(duasHref.categoryItem('hisn:browse-a', 4)).toBe('/duas/category/hisn%3Abrowse-a/4');
  });

  it('opens the editor with an optional id', () => {
    expect(duasHref.mineEdit()).toBe('/duas/mine/edit');
    expect(duasHref.mineEdit('abc')).toBe('/duas/mine/edit?id=abc');
  });

  it('opens the reading view with the URL-encoded id', () => {
    expect(duasHref.mineDetail('abc')).toBe('/duas/mine/abc');
    expect(duasHref.mineDetail('a/b c')).toBe('/duas/mine/a%2Fb%20c');
  });

  it('opens the editor with its reminder row expanded when asked', () => {
    expect(duasHref.mineEdit('abc', { reminder: true })).toBe('/duas/mine/edit?id=abc&reminder=1');
    expect(duasHref.mineEdit(undefined, { reminder: true })).toBe('/duas/mine/edit?reminder=1');
    expect(duasHref.mineEdit('abc', { reminder: false })).toBe('/duas/mine/edit?id=abc');
  });
});

describe('goBackOr', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('pops when history exists', () => {
    jest.mocked(router.canGoBack).mockReturnValue(true);
    goBackOr(duasHref.home);
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('replaces when history is empty', () => {
    jest.mocked(router.canGoBack).mockReturnValue(false);
    goBackOr(duasHref.home);
    expect(router.replace).toHaveBeenCalledWith('/duas');
  });
});
