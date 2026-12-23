import { act, renderHook } from '@testing-library/react-native';

import { useNetworkStatus } from '@/core/network/network-state';
import { ONLINE_DEBOUNCE_MS } from '@/core/network/useOnline';
import { runDeviceContentSync } from '@/core/sync';

import { useQuizDownload } from './useQuizDownload';
import { useQuizReady } from './useQuizReady';

jest.mock('@/core/sync', () => ({ runDeviceContentSync: jest.fn() }));
jest.mock('./useQuizReady', () => ({ useQuizReady: jest.fn() }));

const sync = jest.mocked(runDeviceContentSync);
const quizReady = jest.mocked(useQuizReady);
const settle = (ms = 0) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));

describe('useQuizDownload', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    sync.mockReset().mockResolvedValue({ resources: [] } as never);
    quizReady.mockReturnValue(false);
    useNetworkStatus.setState({ online: true, changedAt: 0 });
  });
  afterEach(() => jest.useRealTimers());

  it('downloads nothing when the questions are there', async () => {
    quizReady.mockReturnValue(true);
    const { result } = await renderHook(() => useQuizDownload());
    expect(result.current.status).toBe('ready');
    expect(sync).not.toHaveBeenCalled();
  });

  it('starts by itself when online, and says so when the questions still did not arrive', async () => {
    let finish: () => void = () => undefined;
    sync.mockReturnValueOnce(new Promise((resolve) => (finish = () => resolve({ resources: [] } as never))));
    const { result } = await renderHook(() => useQuizDownload());
    expect(result.current.status).toBe('downloading');
    expect(sync).toHaveBeenCalledTimes(1);

    finish();
    await settle();
    expect(result.current.status).toBe('failed');

    await act(async () => result.current.retry());
    expect(sync).toHaveBeenCalledTimes(2);
  });

  it('waits while offline and starts when the connection returns', async () => {
    useNetworkStatus.setState({ online: false, changedAt: 0 });
    const { result } = await renderHook(() => useQuizDownload());
    expect(result.current.status).toBe('offline');
    expect(sync).not.toHaveBeenCalled();

    await act(async () => useNetworkStatus.setState({ online: true, changedAt: 1 }));
    await settle(ONLINE_DEBOUNCE_MS);
    expect(sync).toHaveBeenCalledTimes(1);
  });
});
