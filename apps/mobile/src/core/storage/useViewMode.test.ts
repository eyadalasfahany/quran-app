import { act, renderHook } from '@testing-library/react-native';

import { storage, storageKeys } from './mmkv';
import { useViewMode } from './useViewMode';
import { readViewMode, writeViewMode } from './view-mode';

const key = storageKeys.azkarViewMode;

describe('view mode storage', () => {
  beforeEach(() => {
    storage.remove(key);
    storage.remove(storageKeys.duasViewMode);
  });

  it('reads grid when nothing is saved, and list when list is saved', () => {
    expect(readViewMode(key)).toBe('grid');

    writeViewMode(key, 'list');
    expect(readViewMode(key)).toBe('list');
  });

  it('reads grid for any other saved value', () => {
    storage.set(key, 'tiles');

    expect(readViewMode(key)).toBe('grid');
  });

  it('keeps each list under its own key', () => {
    writeViewMode(key, 'list');

    expect(readViewMode(storageKeys.duasViewMode)).toBe('grid');
  });
});

describe('useViewMode', () => {
  beforeEach(() => {
    storage.remove(key);
    storage.remove(storageKeys.duasViewMode);
  });

  it('defaults to grid and re-renders when a switch writes a new mode', async () => {
    const { result } = await renderHook(() => useViewMode(key));
    expect(result.current[0]).toBe('grid');

    await act(async () => result.current[1]('list'));
    expect(result.current[0]).toBe('list');
    expect(storage.getString(key)).toBe('list');
  });

  it('re-renders when the value is written from elsewhere', async () => {
    const { result } = await renderHook(() => useViewMode(key));

    await act(async () => writeViewMode(key, 'list'));
    expect(result.current[0]).toBe('list');
  });

  it('ignores writes to another key', async () => {
    const { result } = await renderHook(() => useViewMode(key));

    await act(async () => writeViewMode(storageKeys.duasViewMode, 'list'));
    expect(result.current[0]).toBe('grid');
  });
});
