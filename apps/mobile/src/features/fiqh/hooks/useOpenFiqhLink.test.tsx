import { act, renderHook } from '@testing-library/react-native';
import { router } from 'expo-router';

import type { HadithCatalogEntry, HadithCollection } from '@/features/hadith/types';
import { useHadithCatalog, useInstalledHadithCollections } from '@/features/hadith/hooks';

import type { FiqhQuoteLink } from '../api/fiqh-api';

import { useOpenFiqhLink } from './useOpenFiqhLink';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/features/hadith/hooks', () => ({
  useInstalledHadithCollections: jest.fn(),
  useHadithCatalog: jest.fn(),
}));

// Placeholder slugs and numbers only (ADR 0106).
const AYAH: FiqhQuoteLink = { kind: 'ayah', start: 0, end: 2, verse_key: '2:255', collection: null, hadith_number: null };

function hadith(collection: string, hadithNumber: string): FiqhQuoteLink {
  return { kind: 'hadith', start: 0, end: 2, verse_key: null, collection, hadith_number: hadithNumber };
}

function installed(slug: string): HadithCollection {
  return { slug } as HadithCollection;
}

const NOT_INSTALLED_ENTRY = { resourceId: 7, slug: 'bukhari', installed: false } as HadithCatalogEntry;
const UNKNOWN_ENTRY = { resourceId: 9, slug: null, installed: false } as HadithCatalogEntry;

function setLibrary(collections: HadithCollection[], catalog: HadithCatalogEntry[]) {
  jest.mocked(useInstalledHadithCollections).mockReturnValue(collections);
  jest.mocked(useHadithCatalog).mockReturnValue(catalog);
}

describe('useOpenFiqhLink', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setLibrary([], [NOT_INSTALLED_ENTRY]);
  });

  it('opens the reader at the verse for an ayah link', async () => {
    const hook = await renderHook(() => useOpenFiqhLink());
    await act(async () => undefined);

    await act(async () => {
      hook.result.current(AYAH);
    });

    expect(router.push).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith('/read/2:255');
  });

  it('opens the hadith reader straight away when the collection is installed', async () => {
    setLibrary([installed('bukhari')], [{ ...NOT_INSTALLED_ENTRY, installed: true }]);
    const hook = await renderHook(() => useOpenFiqhLink());
    await act(async () => undefined);

    await act(async () => {
      hook.result.current(hadith('bukhari', '402.2'));
    });

    expect(router.push).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith('/hadith/bukhari/hadith/402.2');
  });

  it.each([
    ['a number with parentheses', '1431 (2)', '/hadith/bukhari/hadith/1431%20(2)'],
    ['a number with a slash', '8571/1', '/hadith/bukhari/hadith/8571%2F1'],
  ])('encodes %s in the reader route', async (_label, number, expected) => {
    setLibrary([installed('bukhari')], [{ ...NOT_INSTALLED_ENTRY, installed: true }]);
    const hook = await renderHook(() => useOpenFiqhLink());
    await act(async () => undefined);

    await act(async () => {
      hook.result.current(hadith('bukhari', number));
    });

    expect(router.push).toHaveBeenCalledWith(expected);
  });

  it('opens the download sheet of the collection when it is not installed, and not the hadith yet', async () => {
    const hook = await renderHook(() => useOpenFiqhLink());
    await act(async () => undefined);

    await act(async () => {
      hook.result.current(hadith('bukhari', '402.2'));
    });

    expect(router.push).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith('/hadith/downloads?resource=7');
  });

  it('opens the hadith once the collection has been installed, after the download', async () => {
    const hook = await renderHook(() => useOpenFiqhLink());
    await act(async () => undefined);

    await act(async () => {
      hook.result.current(hadith('bukhari', '402.2'));
    });
    expect(router.push).toHaveBeenLastCalledWith('/hadith/downloads?resource=7');

    // The install completes: the library now lists the collection.
    setLibrary([installed('bukhari')], [{ ...NOT_INSTALLED_ENTRY, installed: true }]);
    await act(async () => {
      hook.rerender({});
    });

    expect(router.push).toHaveBeenCalledTimes(2);
    expect(router.push).toHaveBeenLastCalledWith('/hadith/bukhari/hadith/402.2');

    // It opens once only: a later render does not push again.
    await act(async () => {
      hook.rerender({});
    });
    expect(router.push).toHaveBeenCalledTimes(2);
  });

  it('does nothing for a collection the catalogue does not know', async () => {
    setLibrary([], [UNKNOWN_ENTRY]);
    const hook = await renderHook(() => useOpenFiqhLink());
    await act(async () => undefined);

    await act(async () => {
      hook.result.current(hadith('unknownslug', '1'));
    });

    expect(router.push).not.toHaveBeenCalled();
  });
});
