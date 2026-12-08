import { getChapter } from '@/features/reader/data/chapters';
import type { HadithCatalogEntry, HadithCollection } from '@/features/hadith/types';
import { useHadithCatalog, useInstalledHadithCollections } from '@/features/hadith/hooks';

import { renderUi } from '../../../../jest/render-ui';
import type { FiqhQuoteLink } from '../api/fiqh-api';

import { useFiqhLinkLabel } from './useFiqhLinkLabel';

jest.mock('@/core/db/content/open', () => ({
  openContentDb: jest.fn(() => ({ executor: {} })),
  useContentDb: jest.fn(() => ({ ready: true, error: null })),
}));
jest.mock('@/features/reader/data/chapters', () => ({
  ...jest.requireActual<typeof import('@/features/reader/data/chapters')>('@/features/reader/data/chapters'),
  getChapter: jest.fn(),
}));
jest.mock('@/features/hadith/hooks', () => ({
  useInstalledHadithCollections: jest.fn(),
  useHadithCatalog: jest.fn(),
}));

// Placeholder names and numbers only (ADR 0106): no real surah or collection title is in a test.
const CHAPTER = {
  id: 9,
  nameArabic: 'سورة تجريبية',
  nameSimple: 'Test surah',
  nameEn: 'Test surah',
  revelationPlace: 'makkah' as const,
  revelationOrder: 1,
  versesCount: 300,
  bismillahPre: 1,
  bismillahText: null,
  bismillahImlaei: null,
  pageStart: 1,
  pageEnd: 2,
};

const ENTRY = {
  resourceId: 7,
  slug: 'bukhari',
  name: 'Test collection',
  nameAr: 'كتاب تجريبي',
  authorEn: null,
  authorAr: null,
  version: 1,
  packSizeBytes: 1,
  installed: false,
} as HadithCatalogEntry;

function ayah(verseKey: string | null): FiqhQuoteLink {
  return { kind: 'ayah', start: 0, end: 1, verse_key: verseKey, collection: null, hadith_number: null };
}

function hadith(collection: string | null, hadithNumber: string | null): FiqhQuoteLink {
  return { kind: 'hadith', start: 0, end: 1, verse_key: null, collection, hadith_number: hadithNumber };
}

type Labeler = (link: FiqhQuoteLink) => string | null;

// Renders the hook once and returns its labeller (renderUi supplies the i18n and theme providers).
async function labeler(locale: 'ar' | 'en' = 'ar'): Promise<Labeler> {
  let label: Labeler = () => null;
  function Probe() {
    label = useFiqhLinkLabel();
    return null;
  }
  await renderUi(<Probe />, { locale });
  return label;
}

describe('useFiqhLinkLabel', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(getChapter).mockReturnValue(CHAPTER);
    jest.mocked(useInstalledHadithCollections).mockReturnValue([]);
    jest.mocked(useHadithCatalog).mockReturnValue([ENTRY]);
  });

  it('labels an ayah with the surah name and the ayah number in Arabic', async () => {
    const label = await labeler('ar');

    expect(label(ayah('9:12'))).toBe('آية · سورة تجريبية ١٢');
    expect(getChapter).toHaveBeenCalledWith({}, 9);
  });

  it('labels an ayah with the transliterated surah name in English', async () => {
    const label = await labeler('en');

    expect(label(ayah('9:12'))).toBe('Verse · Test surah 12');
  });

  it('returns null for an ayah whose surah the database does not have', async () => {
    jest.mocked(getChapter).mockReturnValue(undefined);
    const label = await labeler('ar');

    expect(label(ayah('9:12'))).toBeNull();
  });

  it('returns null for an ayah with no verse key', async () => {
    const label = await labeler('ar');

    expect(label(ayah(null))).toBeNull();
  });

  it('labels a hadith with the collection title and its number in Arabic', async () => {
    const label = await labeler('ar');

    expect(label(hadith('bukhari', '402.2'))).toBe('حديث · كتاب تجريبي ٤٠٢٫٢');
  });

  it('labels a hadith with the English collection name and the number in English', async () => {
    const label = await labeler('en');

    expect(label(hadith('bukhari', '1431 (2)'))).toBe('Hadith · Test collection 1431 (2)');
  });

  it('uses the installed row when the collection is installed', async () => {
    jest.mocked(useInstalledHadithCollections).mockReturnValue([
      { resourceId: 7, slug: 'bukhari', number: 1, titleAr: 'كتاب مثبت', titleEn: null } as HadithCollection,
    ]);
    const label = await labeler('ar');

    expect(label(hadith('bukhari', '1'))).toBe('حديث · كتاب مثبت ١');
  });

  it('returns null for a collection the catalogue does not know', async () => {
    const label = await labeler('ar');

    expect(label(hadith('unknownslug', '1'))).toBeNull();
    expect(label(hadith(null, '1'))).toBeNull();
    expect(label(hadith('bukhari', null))).toBeNull();
  });
});
