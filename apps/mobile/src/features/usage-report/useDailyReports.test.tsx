import { act, cleanup, renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import { useNetworkStatus } from '@/core/network/network-state';

import { RUN_GAP_MS, useDailyReports } from './useDailyReports';
import { sendPendingReports, type ReportRunOutcome } from './send-reports';

jest.mock('./send-reports', () => ({ sendPendingReports: jest.fn() }));

const sendMock = sendPendingReports as jest.MockedFunction<typeof sendPendingReports>;

/** Runs the first-frame timer (0 ms) and any promise it started. */
async function tick(): Promise<void> {
  await act(async () => {
    jest.advanceTimersByTime(10);
  });
}

describe('useDailyReports', () => {
  let foreground: ((state: AppStateStatus) => void) | undefined;
  let clock: number;

  beforeEach(() => {
    jest.useFakeTimers();
    clock = 1_000_000_000;
    jest.spyOn(Date, 'now').mockImplementation(() => clock);
    sendMock.mockReset().mockResolvedValue('done');
    useNetworkStatus.setState({ online: true, changedAt: 0 });
    foreground = undefined;
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      foreground = listener as (state: AppStateStatus) => void;
      return { remove: jest.fn() } as unknown as ReturnType<typeof AppState.addEventListener>;
    });
  });

  afterEach(() => {
    cleanup();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('does nothing while disabled', async () => {
    await renderHook(() => useDailyReports(false));
    await tick();
    expect(sendMock).not.toHaveBeenCalled();
  });

  it('runs once after the first frame', async () => {
    await renderHook(() => useDailyReports(true));
    expect(sendMock).not.toHaveBeenCalled();
    await tick();
    expect(sendMock).toHaveBeenCalledTimes(1);
  });

  it('runs on return to the foreground, but not again within 10 minutes', async () => {
    await renderHook(() => useDailyReports(true));
    await tick();

    clock += RUN_GAP_MS - 1;
    await act(async () => foreground?.('active'));
    expect(sendMock).toHaveBeenCalledTimes(1);

    clock += 1;
    await act(async () => foreground?.('active'));
    expect(sendMock).toHaveBeenCalledTimes(2);
  });

  it('ignores backgrounding', async () => {
    await renderHook(() => useDailyReports(true));
    await tick();
    clock += RUN_GAP_MS * 2;
    await act(async () => foreground?.('background'));
    expect(sendMock).toHaveBeenCalledTimes(1);
  });

  it('runs again at once after the last run stopped for being offline', async () => {
    sendMock.mockResolvedValueOnce('offline' as ReportRunOutcome);
    await renderHook(() => useDailyReports(true));
    await tick();

    await act(async () => foreground?.('active'));
    expect(sendMock).toHaveBeenCalledTimes(2);
  });

  it('runs when the phone comes back online, even inside the 10-minute gap after an offline run', async () => {
    useNetworkStatus.setState({ online: false, changedAt: 0 });
    sendMock.mockResolvedValueOnce('offline' as ReportRunOutcome);
    await renderHook(() => useDailyReports(true));
    await tick();
    expect(sendMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      useNetworkStatus.setState({ online: true, changedAt: clock });
    });
    expect(sendMock).toHaveBeenCalledTimes(2);
  });

  it('waits out the 10-minute gap when the phone comes back online after a finished run', async () => {
    useNetworkStatus.setState({ online: false, changedAt: 0 });
    await renderHook(() => useDailyReports(true));
    await tick();
    expect(sendMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      useNetworkStatus.setState({ online: true, changedAt: clock });
    });
    expect(sendMock).toHaveBeenCalledTimes(1);
  });
});
