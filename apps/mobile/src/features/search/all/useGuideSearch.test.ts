import { renderHook, waitFor } from '@testing-library/react-native';

import { ensureGuideIndex } from './guideIndex';
import { searchGuides } from './guideSearch';
import { useGuideSearch } from './useGuideSearch';

jest.mock('@/core/i18n', () => ({ useLocale: () => 'ar' }));
jest.mock('react-i18next', () => {
  const t = (key: string) => key;
  return { useTranslation: () => ({ t }) };
});
jest.mock('./guideIndex', () => ({ ensureGuideIndex: jest.fn() }));
jest.mock('./guideSearch', () => ({ searchGuides: jest.fn(() => [{ href: '/x' }]) }));

const index = { entries: [] };

beforeEach(() => {
  jest.mocked(ensureGuideIndex).mockReset().mockResolvedValue(index as never);
  jest.mocked(searchGuides).mockClear();
});

describe('useGuideSearch', () => {
  it('is not ready and runs nothing with an empty query', async () => {
    const hook = await renderHook(() => useGuideSearch('  ', true));

    expect(hook.result.current).toEqual({ hits: [], ready: false });
    expect(ensureGuideIndex).not.toHaveBeenCalled();
  });

  it('searches the index once it is ready', async () => {
    const hook = await renderHook(() => useGuideSearch('الحج', true));

    await waitFor(() => expect(hook.result.current.ready).toBe(true));
    expect(hook.result.current.hits).toEqual([{ href: '/x' }]);
    expect(searchGuides).toHaveBeenCalledWith(index, ['الحج'], 50);
  });

  it('is not run while disabled', async () => {
    await renderHook(() => useGuideSearch('الحج', false));

    expect(ensureGuideIndex).not.toHaveBeenCalled();
  });
});
