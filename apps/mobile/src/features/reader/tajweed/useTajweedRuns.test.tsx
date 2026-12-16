import { act, renderHook } from '@testing-library/react-native';

import { loadTajweed, useTajweedRuns } from './tajweed-store';

// One module instance for this file: the first test runs before the data is loaded, the rest after.
const mockRows = [
  { runs: '0.3.7,4.6.0', verse_id: 1 },
  { runs: '', verse_id: 2 },
];

jest.mock('expo-sqlite', () => ({
  importDatabaseFromAssetAsync: jest.fn(() => Promise.resolve()),
  openDatabaseAsync: jest.fn(() =>
    Promise.resolve({ closeAsync: jest.fn(() => Promise.resolve()), getAllAsync: jest.fn(() => Promise.resolve(mockRows)) }),
  ),
}));

describe('useTajweedRuns', () => {
  it('returns null until the data is loaded, then re-renders with the runs', async () => {
    const hook = await renderHook(() => useTajweedRuns(1, true));
    expect(hook.result.current).toBeNull();

    await act(async () => {
      await loadTajweed();
    });

    expect(hook.result.current).toEqual([
      { colour: 'grey', end: 3, start: 0 },
      { colour: 'darkred', end: 6, start: 4 },
    ]);
  });

  it('returns the same array on every render of a verse', async () => {
    const first = await renderHook(() => useTajweedRuns(1, true));
    const again = await renderHook(() => useTajweedRuns(1, true));

    expect(again.result.current).toBe(first.result.current);
  });

  it('returns no runs for a verse without a row', async () => {
    expect((await renderHook(() => useTajweedRuns(2, true))).result.current).toEqual([]);
    expect((await renderHook(() => useTajweedRuns(999, true))).result.current).toEqual([]);
  });

  it('returns null when disabled or when the verse id is missing', async () => {
    expect((await renderHook(() => useTajweedRuns(1, false))).result.current).toBeNull();
    expect((await renderHook(() => useTajweedRuns(null, true))).result.current).toBeNull();
    expect((await renderHook(() => useTajweedRuns(undefined, true))).result.current).toBeNull();
  });
});
