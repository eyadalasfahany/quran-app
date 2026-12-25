import { act, renderHook } from '@testing-library/react-native';

import { watchTable } from '@/core/db/user/watch-table';

import { useScopeProgress } from './hooks';
import { liveScopeProgressQuery } from './live-queries';

jest.mock('@/core/db/user/open', () => ({ openUserDb: () => ({ db: {} }) }));
jest.mock('@/core/db/user/watch-table', () => ({ watchTable: jest.fn() }));
jest.mock('./live-queries', () => ({ liveScopeProgressQuery: jest.fn() }));

const query = jest.mocked(liveScopeProgressQuery);
const row = (itemKey: string) => ({ completedAt: 1, currentCount: 1, itemKey, periodKey: 'p', scopeKey: 's', updatedAt: 1 });
const stop = jest.fn();
let change: () => void;

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(watchTable).mockImplementation((_table, onChange) => {
    change = onChange;
    return stop;
  });
});

describe('useScopeProgress', () => {
  it('reads the rows, reads them again when the table changes, and stops on unmount', async () => {
    query.mockResolvedValueOnce([row('a')] as never);
    const { result, unmount } = await renderHook(() => useScopeProgress('s', 'p'));
    expect(result.current.data).toEqual([row('a')]);
    expect(watchTable).toHaveBeenCalledWith('azkar_progress', expect.any(Function));

    query.mockResolvedValueOnce([row('a'), row('b')] as never);
    await act(async () => change());
    expect(result.current.data).toHaveLength(2);

    await unmount();
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('reads the new period when it rolls over', async () => {
    query.mockResolvedValue([] as never);
    const { rerender } = await renderHook(({ period }: { period: string }) => useScopeProgress('s', period), {
      initialProps: { period: '2026-12-26' },
    });
    await rerender({ period: '2026-12-27' });

    expect(query).toHaveBeenLastCalledWith(expect.anything(), 's', '2026-12-27');
  });

  it('keeps the last rows when a read fails', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    query.mockResolvedValueOnce([row('a')] as never);
    const { result } = await renderHook(() => useScopeProgress('s', 'p'));

    query.mockRejectedValueOnce(new Error('busy'));
    await act(async () => change());

    expect(result.current.data).toEqual([row('a')]);
    warn.mockRestore();
  });
});
