import { act, renderHook } from '@testing-library/react-native';

import { storage, storageKeys } from '@/core/storage/mmkv';

import { useNamesViewMode } from './hooks';

describe('useNamesViewMode', () => {
  beforeEach(() => {
    storage.remove(storageKeys.namesViewMode);
  });

  it('defaults to grid and re-renders when the switch writes a new mode', async () => {
    const { result } = await renderHook(() => useNamesViewMode());
    expect(result.current[0]).toBe('grid');

    await act(async () => result.current[1]('list'));
    expect(result.current[0]).toBe('list');

    await act(async () => result.current[1]('grid'));
    expect(result.current[0]).toBe('grid');
  });
});
