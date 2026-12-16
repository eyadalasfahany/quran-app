import { act, renderHook } from '@testing-library/react-native';
import { router } from 'expo-router';

import type { HadithCatalogEntry, HadithCollection } from '@/features/hadith/types';
import { useHadithCatalog, useInstalledHadithCollections } from '@/features/hadith/hooks';

import { useOpenHadith } from './useOpenHadith';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/features/hadith/hooks', () => ({
  useInstalledHadithCollections: jest.fn(),
  useHadithCatalog: jest.fn(),
}));

const ENTRY = { resourceId: 7, slug: 'tirmidhi', installed: false } as HadithCatalogEntry;

function setLibrary(collections: HadithCollection[], catalog: HadithCatalogEntry[]) {
  jest.mocked(useInstalledHadithCollections).mockReturnValue(collections);
  jest.mocked(useHadithCatalog).mockReturnValue(catalog);
}

describe('useOpenHadith', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('opens the hadith reader when the collection is installed', async () => {
    setLibrary([{ slug: 'tirmidhi' } as HadithCollection], [{ ...ENTRY, installed: true }]);
    const hook = await renderHook(() => useOpenHadith());
    await act(async () => {
      hook.result.current('tirmidhi', '3507');
    });
    expect(router.push).toHaveBeenCalledTimes(1);
    expect(jest.mocked(router.push).mock.calls[0]?.[0]).toEqual(expect.stringContaining('3507'));
  });

  it('opens the download sheet first, then the hadith once the collection is installed', async () => {
    setLibrary([], [ENTRY]);
    const hook = await renderHook(() => useOpenHadith());
    await act(async () => {
      hook.result.current('tirmidhi', '3507');
    });
    expect(router.push).toHaveBeenCalledTimes(1);
    expect(jest.mocked(router.push).mock.calls[0]?.[0]).toEqual(expect.stringContaining('7'));

    setLibrary([{ slug: 'tirmidhi' } as HadithCollection], [{ ...ENTRY, installed: true }]);
    await hook.rerender({});
    await act(async () => undefined);
    expect(router.push).toHaveBeenCalledTimes(2);
    expect(jest.mocked(router.push).mock.calls[1]?.[0]).toEqual(expect.stringContaining('3507'));
  });

  it('does nothing for a collection the catalogue does not know', async () => {
    setLibrary([], []);
    const hook = await renderHook(() => useOpenHadith());
    await act(async () => {
      hook.result.current('tirmidhi', '3507');
    });
    expect(router.push).not.toHaveBeenCalled();
  });
});
