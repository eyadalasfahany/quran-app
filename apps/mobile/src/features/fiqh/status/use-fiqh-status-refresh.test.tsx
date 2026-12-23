import { renderHook, act, waitFor } from '@testing-library/react-native';
import type { AppStateStatus } from 'react-native';
import { AppState } from 'react-native';

import { getFiqhStatus } from '../api/fiqh-api';
import { useFiqhStatusRefresh } from './use-fiqh-status-refresh';
import { useFiqhStatusStore } from './store';

jest.mock('../api/fiqh-api');
const mockGetFiqhStatus = getFiqhStatus as jest.MockedFunction<typeof getFiqhStatus>;

describe('useFiqhStatusRefresh', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetFiqhStatus.mockResolvedValue(null);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('calls getFiqhStatus on mount', async () => {
    mockGetFiqhStatus.mockResolvedValue(true);

    renderHook(() => useFiqhStatusRefresh());

    await waitFor(() => {
      expect(mockGetFiqhStatus).toHaveBeenCalledTimes(1);
    });
  });

  it('updates store when status is true', async () => {
    mockGetFiqhStatus.mockResolvedValue(true);

    renderHook(() => useFiqhStatusRefresh());

    await waitFor(() => {
      expect(useFiqhStatusStore.getState().enabled).toBe(true);
    });
  });

  it('updates store when status is false', async () => {
    mockGetFiqhStatus.mockResolvedValue(false);

    renderHook(() => useFiqhStatusRefresh());

    await waitFor(() => {
      expect(useFiqhStatusStore.getState().enabled).toBe(false);
    });
  });

  it('keeps the previous value when getFiqhStatus returns null', async () => {
    // Set initial value
    useFiqhStatusStore.getState().setEnabled(true);
    mockGetFiqhStatus.mockResolvedValue(null);

    renderHook(() => useFiqhStatusRefresh());

    await waitFor(() => {
      expect(mockGetFiqhStatus).toHaveBeenCalled();
    });

    // Should still be true (offline scenario)
    expect(useFiqhStatusStore.getState().enabled).toBe(true);
  });

  it('calls refresh when AppState becomes active', async () => {
    let appStateCallback: ((state: AppStateStatus) => void) | null = null;

    jest.spyOn(AppState, 'addEventListener').mockImplementation((_event, listener) => {
      appStateCallback = listener;
      return { remove: jest.fn() } as never;
    });

    mockGetFiqhStatus.mockResolvedValue(true);

    renderHook(() => useFiqhStatusRefresh());

    await waitFor(() => {
      expect(mockGetFiqhStatus).toHaveBeenCalledTimes(1);
    });

    await act(async () => {
      appStateCallback?.('active');
    });

    await waitFor(() => {
      expect(mockGetFiqhStatus).toHaveBeenCalledTimes(2);
    });
  });

  it('removes the AppState subscription on unmount', async () => {
    const removeSubscription = jest.fn();
    jest.spyOn(AppState, 'addEventListener').mockReturnValue({
      remove: removeSubscription,
    } as never);

    const { unmount } = await renderHook(() => useFiqhStatusRefresh());

    await act(async () => {
      unmount();
    });

    expect(removeSubscription).toHaveBeenCalled();
  });
});
