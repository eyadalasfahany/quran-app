import { act, renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import { getCurrentAnnouncement, type Announcement } from '@/core/api';
import { ROUTE_SETTLE_MS } from '@/core/layout/useRouteSettled';
import { storage, storageKeys } from '@/core/storage/mmkv';

import { hasSeen, markSeen } from './seen';
import { useAppPopupStore } from './store';
import { useWhatsNew } from './use-whats-new';

// The route segments the hook reads. Tabs are under the (main) group; a sheet is a root route above it.
const mockSegments = { value: ['(main)', '(home)'] as string[] };

jest.mock('expo-router', () => ({
  useSegments: () => mockSegments.value,
}));

// The OTA state the hook reads. Updates are enabled, as in a release build.
const mockUpdates = { isChecking: false, isDownloading: false, isUpdatePending: false };

jest.mock('expo-updates', () => ({
  isEnabled: true,
  useUpdates: () => mockUpdates,
}));

jest.mock('@/core/api', () => ({
  getCurrentAnnouncement: jest.fn(),
}));

const mockGetCurrent = getCurrentAnnouncement as jest.MockedFunction<typeof getCurrentAnnouncement>;

function announcement(id: number): Announcement {
  return {
    id,
    title: { ar: `FIXTURE announcement ${id}`, en: `FIXTURE announcement ${id}` },
    intro: null,
    image_url: null,
    items: [],
  };
}

// Lets the check finish: it awaits the API call, then sets state.
async function settle(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

describe('useWhatsNew', () => {
  let appStateListener: ((state: AppStateStatus) => void) | undefined;

  beforeEach(() => {
    storage.remove(storageKeys.whatsNew.seenIds);
    mockSegments.value = ['(main)', '(home)'];
    Object.assign(mockUpdates, { isChecking: false, isDownloading: false, isUpdatePending: false });
    useAppPopupStore.setState({
      forceUpdateChecked: true,
      forceUpdateVisible: false,
      tabIntroVisible: false,
      whatsNewVisible: false,
    });
    mockGetCurrent.mockReset().mockResolvedValue(announcement(1));
    appStateListener = undefined;
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      appStateListener = listener as (state: AppStateStatus) => void;
      return { remove: jest.fn() } as unknown as ReturnType<typeof AppState.addEventListener>;
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('shows the newest unseen announcement once and marks it seen', async () => {
    const { result } = await renderHook(() => useWhatsNew());
    await settle();

    expect(result.current.announcement?.id).toBe(1);
    expect(hasSeen(1)).toBe(true);

    await act(async () => {
      result.current.close();
    });
    expect(result.current.announcement).toBeNull();

    // Back to the foreground in the same session: no second popup.
    await act(async () => {
      appStateListener?.('active');
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(result.current.announcement).toBeNull();
  });

  it('stays on screen on the renders after it is marked seen', async () => {
    const { result, rerender } = await renderHook(() => useWhatsNew());
    await settle();
    await act(async () => {
      rerender(undefined);
    });
    await settle();

    expect(hasSeen(1)).toBe(true);
    expect(result.current.announcement?.id).toBe(1);
  });

  it('shows nothing when the newest live announcement is already seen', async () => {
    // Two are live, the newer one (2) already seen: the endpoint offers only the newest, so nothing shows.
    markSeen(2);
    mockGetCurrent.mockResolvedValue(announcement(2));

    const { result } = await renderHook(() => useWhatsNew());
    await settle();

    expect(result.current.announcement).toBeNull();
  });

  it('shows nothing when nothing is live', async () => {
    mockGetCurrent.mockResolvedValue(null);

    const { result } = await renderHook(() => useWhatsNew());
    await settle();

    expect(result.current.announcement).toBeNull();
  });

  it('waits on a non-main route, then shows over the tabs', async () => {
    mockSegments.value = ['reader-settings'];
    const { result, rerender } = await renderHook(() => useWhatsNew());
    await settle();

    expect(result.current.announcement).toBeNull();
    expect(hasSeen(1)).toBe(false);

    mockSegments.value = ['(main)', '(home)'];
    await act(async () => {
      rerender(undefined);
    });
    // The sheet that was left is still closing.
    expect(result.current.announcement).toBeNull();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, ROUTE_SETTLE_MS + 50));
    });
    expect(result.current.announcement?.id).toBe(1);
  });

  it('waits for the force-update check to settle, then shows when no update is needed', async () => {
    useAppPopupStore.setState({ forceUpdateChecked: false });
    const { result } = await renderHook(() => useWhatsNew());
    await settle();

    expect(result.current.announcement).toBeNull();
    expect(hasSeen(1)).toBe(false);

    await act(async () => {
      useAppPopupStore.setState({ forceUpdateChecked: true });
    });
    expect(result.current.announcement?.id).toBe(1);
    expect(hasSeen(1)).toBe(true);
  });

  it('never shows, and never marks seen, when the check finds an update', async () => {
    useAppPopupStore.setState({ forceUpdateChecked: false });
    const { result } = await renderHook(() => useWhatsNew());
    await settle();

    await act(async () => {
      useAppPopupStore.setState({ forceUpdateChecked: true, forceUpdateVisible: true });
    });
    await settle();

    expect(result.current.announcement).toBeNull();
    expect(hasSeen(1)).toBe(false);
  });

  it('shows nothing while an OTA update is checking or downloading', async () => {
    mockUpdates.isChecking = true;
    const { result, rerender } = await renderHook(() => useWhatsNew());
    await settle();
    expect(result.current.announcement).toBeNull();

    mockUpdates.isChecking = false;
    mockUpdates.isDownloading = true;
    await act(async () => {
      rerender(undefined);
    });
    expect(result.current.announcement).toBeNull();
    expect(hasSeen(1)).toBe(false);
  });

  it('shows once the OTA download has finished with no update pending', async () => {
    mockUpdates.isDownloading = true;
    const { result, rerender } = await renderHook(() => useWhatsNew());
    await settle();
    expect(result.current.announcement).toBeNull();

    mockUpdates.isDownloading = false;
    await act(async () => {
      rerender(undefined);
    });
    expect(result.current.announcement?.id).toBe(1);
    expect(hasSeen(1)).toBe(true);
  });

  it('never shows while an OTA update is pending', async () => {
    mockUpdates.isUpdatePending = true;
    const { result } = await renderHook(() => useWhatsNew());
    await settle();

    expect(result.current.announcement).toBeNull();
    expect(hasSeen(1)).toBe(false);
  });

  it.each([
    ['the force-update popup appears', () => useAppPopupStore.setState({ forceUpdateVisible: true })],
    ['an OTA update becomes pending', () => Object.assign(mockUpdates, { isUpdatePending: true })],
  ])('unmarks a showing announcement when %s before either button is tapped', async (_case, preempt) => {
    const { result, rerender } = await renderHook(() => useWhatsNew());
    await settle();
    expect(result.current.announcement?.id).toBe(1);
    expect(hasSeen(1)).toBe(true);

    await act(async () => {
      preempt();
      rerender(undefined);
    });
    expect(result.current.announcement).toBeNull();
    // Not seen any more, so it shows after the update's reload.
    expect(hasSeen(1)).toBe(false);
  });

  it('clears the whatsNewVisible claim when the announcement is pre-empted, so tab intros are not blocked', async () => {
    const { result, rerender } = await renderHook(() => useWhatsNew());
    await settle();
    // The show effect claimed the popup store while the dialog is up.
    expect(useAppPopupStore.getState().whatsNewVisible).toBe(true);

    await act(async () => {
      useAppPopupStore.setState({ forceUpdateVisible: true });
      rerender(undefined);
    });

    expect(result.current.announcement).toBeNull();
    expect(useAppPopupStore.getState().whatsNewVisible).toBe(false);
  });

  it('keeps the whatsNewVisible claim when the dialog is closed: the gate clears it once the dialog has hidden', async () => {
    const { result } = await renderHook(() => useWhatsNew());
    await settle();
    expect(useAppPopupStore.getState().whatsNewVisible).toBe(true);

    await act(async () => {
      result.current.close();
    });

    expect(useAppPopupStore.getState().whatsNewVisible).toBe(true);
  });

  it('shows a pre-empted announcement again on the next launch', async () => {
    const first = await renderHook(() => useWhatsNew());
    await settle();
    await act(async () => {
      useAppPopupStore.setState({ forceUpdateVisible: true });
    });
    expect(hasSeen(1)).toBe(false);
    await first.unmount();

    // The reload: a fresh mount with no update pop-up.
    useAppPopupStore.setState({ forceUpdateVisible: false });
    const { result } = await renderHook(() => useWhatsNew());
    await settle();
    expect(result.current.announcement?.id).toBe(1);
  });

  it('keeps an answered announcement seen when an update popup appears later', async () => {
    const { result } = await renderHook(() => useWhatsNew());
    await settle();
    await act(async () => {
      result.current.close();
    });

    await act(async () => {
      useAppPopupStore.setState({ forceUpdateVisible: true });
    });
    expect(hasSeen(1)).toBe(true);
  });

  it('shows nothing while the force-update popup is visible', async () => {
    useAppPopupStore.setState({ forceUpdateVisible: true });
    const { result } = await renderHook(() => useWhatsNew());
    await settle();

    expect(result.current.announcement).toBeNull();
    expect(hasSeen(1)).toBe(false);
  });

  it('waits while a tab intro is visible, then shows once it closes', async () => {
    useAppPopupStore.setState({ tabIntroVisible: true });
    const { result } = await renderHook(() => useWhatsNew());
    await settle();

    expect(result.current.announcement).toBeNull();
    expect(hasSeen(1)).toBe(false);

    await act(async () => {
      useAppPopupStore.setState({ tabIntroVisible: false });
    });
    await settle();

    expect(result.current.announcement?.id).toBe(1);
    expect(hasSeen(1)).toBe(true);
  });

  it('shows nothing offline', async () => {
    mockGetCurrent.mockRejectedValue(new Error('Network request failed'));

    const { result } = await renderHook(() => useWhatsNew());
    await settle();

    expect(result.current.announcement).toBeNull();
  });

  it('checks again on return to the foreground', async () => {
    mockGetCurrent.mockResolvedValueOnce(null).mockResolvedValueOnce(announcement(3));
    const { result } = await renderHook(() => useWhatsNew());
    await settle();
    expect(result.current.announcement).toBeNull();

    await act(async () => {
      appStateListener?.('active');
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(result.current.announcement?.id).toBe(3);
  });
});
