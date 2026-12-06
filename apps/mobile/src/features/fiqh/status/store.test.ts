import { renderHook, act } from '@testing-library/react-native';

import { storage, storageKeys } from '@/core/storage/mmkv';

import { useFiqhStatusStore } from './store';

describe('useFiqhStatusStore', () => {
  beforeEach(() => {
    // Reset the store to initial state before each test
    jest.clearAllMocks();
  });

  it('defaults enabled to false', () => {
    // Check the default value directly
    expect(useFiqhStatusStore.getState().enabled).toBe(false);
  });

  it('setEnabled updates state and persists to MMKV', async () => {
    const { result } = await renderHook(() => useFiqhStatusStore());

    await act(async () => {
      result.current.setEnabled(true);
    });

    expect(result.current.enabled).toBe(true);
    expect(storage.getBoolean(storageKeys.fiqh.enabled)).toBe(true);
  });

  it('setEnabled false persists false', async () => {
    // Set to true first
    useFiqhStatusStore.getState().setEnabled(true);
    expect(storage.getBoolean(storageKeys.fiqh.enabled)).toBe(true);

    const { result } = await renderHook(() => useFiqhStatusStore());

    await act(async () => {
      result.current.setEnabled(false);
    });

    expect(result.current.enabled).toBe(false);
    expect(storage.getBoolean(storageKeys.fiqh.enabled)).toBe(false);
  });
});
