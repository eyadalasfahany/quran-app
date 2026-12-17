import { act, renderHook } from '@testing-library/react-native';

import { useReaderSettings } from '../settings';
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

  describe('with colours switched off (ADR 0121)', () => {
    beforeAll(async () => {
      await act(async () => {
        await loadTajweed();
      });
    });

    afterEach(() => {
      useReaderSettings.getState().setTajweedColourShown('grey', true);
      useReaderSettings.getState().setTajweedColourShown('darkred', true);
    });

    it('drops the runs of a hidden colour and keeps the others', async () => {
      useReaderSettings.getState().setTajweedColourShown('grey', false);
      const hook = await renderHook(() => useTajweedRuns(1, true));
      expect(hook.result.current).toEqual([{ colour: 'darkred', end: 6, start: 4 }]);
    });

    it('returns no runs when every colour of the verse is hidden', async () => {
      useReaderSettings.getState().setTajweedColourShown('grey', false);
      useReaderSettings.getState().setTajweedColourShown('darkred', false);
      const hook = await renderHook(() => useTajweedRuns(1, true));
      expect(hook.result.current).toEqual([]);
    });

    it('updates when a colour is switched back on, and keeps one array while nothing changes', async () => {
      const hook = await renderHook(() => useTajweedRuns(1, true));
      const before = hook.result.current;
      useReaderSettings.getState().setTajweedColourShown('grey', false);
      await hook.rerender({});
      expect(hook.result.current).toEqual([{ colour: 'darkred', end: 6, start: 4 }]);
      await hook.rerender({});
      expect(hook.result.current).toBe(hook.result.current);
      useReaderSettings.getState().setTajweedColourShown('grey', true);
      await hook.rerender({});
      expect(hook.result.current).toEqual(before);
    });
  });
});
