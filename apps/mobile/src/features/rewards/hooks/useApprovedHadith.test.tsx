import { renderHook } from '@testing-library/react-native';

import * as content from '@/core/db/content/open';

import { useApprovedHadith } from './useApprovedHadith';

describe('useApprovedHadith', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('is null for a badge with no approved hadith', async () => {
    const { result } = await renderHook(() => useApprovedHadith(undefined));
    expect(result.current).toBeNull();
  });

  it('returns the collection and the number with no text while the content database is not ready', async () => {
    jest.spyOn(content, 'useContentDb').mockReturnValue({ ready: false, error: null });
    const { result } = await renderHook(() => useApprovedHadith({ collection: 'muslim', number: 1830 }));
    expect(result.current).toEqual({
      collectionSlug: 'muslim',
      number: '1830',
      textAr: null,
      bookTitleAr: null,
      collectionTitleAr: null,
    });
  });

  it('returns no text when the content database cannot be opened', async () => {
    jest.spyOn(content, 'useContentDb').mockReturnValue({ ready: true, error: null });
    jest.spyOn(content, 'openContentDb').mockImplementation(() => {
      throw new Error('not installed');
    });
    const { result } = await renderHook(() => useApprovedHadith({ collection: 'bukhari', number: 6405 }));
    expect(result.current?.textAr).toBeNull();
    expect(result.current?.number).toBe('6405');
  });
});
