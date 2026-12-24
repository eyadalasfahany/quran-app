import { act } from '@testing-library/react-native';

import { useModalPresence } from '@/core/layout/open-modals';
import { ROUTE_SETTLE_MS } from '@/core/layout/useRouteSettled';
import { ThemeProvider } from '@/core/theme';
import { storage, storageKeys } from '@/core/storage/mmkv';
import { usePlayerStore } from '@/features/audio/playerStore';
import { useAppPopupStore } from '@/features/whats-new/store';

import { renderUi } from '../../../../jest/render-ui';
import { markRewardsIntroSeen } from '../intro';
import type { Celebration } from '../state/contract';

import { CELEBRATION_CLAIM, CelebrationGate } from './CelebrationGate';
import { REWARDS_INTRO_CLAIM, RewardsIntroGate } from './RewardsIntroGate';

const mockSegments: { value: string[] } = { value: ['(main)', '(home)'] };
jest.mock('expo-router', () => ({ useSegments: () => mockSegments.value }));

const mockUpdates = { isChecking: false, isDownloading: false, isUpdatePending: false };
jest.mock('expo-updates', () => ({
  isEnabled: true,
  useUpdates: () => mockUpdates,
}));

const mockDiscover: { tourStep: string | null } = { tourStep: null };
jest.mock('@/features/discover/hooks/useDiscover', () => ({
  useDiscoverState: () => ({ tourStep: mockDiscover.tourStep }),
}));

const mockCelebration: { value: Celebration | null } = { value: null };
const mockFinish = jest.fn();
jest.mock('../state/rewards-store', () => ({
  useCelebration: () => mockCelebration.value,
  finishCelebration: (shown: unknown) => mockFinish(shown),
}));

// The dialog is stubbed: these tests check the gate's decisions, the dialog has its own suite.
const mockDialog: { props: { visible: boolean; celebration: Celebration | null; onClose(): void; onHidden?(): void } | null } = { props: null };
jest.mock('./BadgeEarnedDialog', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  return {
    BadgeEarnedDialog: (props: { visible: boolean; celebration: Celebration | null; onClose(): void; onHidden?(): void }) => {
      mockDialog.props = props;
      return createElement('BadgeEarnedDialogStub', { visible: props.visible });
    },
  };
});

// The intro's sheet is wrapped too, so the test can open and close it as the sheet would.
const mockSheet: { props: { visible: boolean; onClose(): void; onHidden?(): void } | null } = { props: null };
jest.mock('./RewardsIntroDialog', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  return {
    RewardsIntroDialog: (props: { visible: boolean; onClose(): void; onHidden?(): void }) => {
      mockSheet.props = props;
      return createElement('RewardsIntroDialogStub', { visible: props.visible });
    },
  };
});

const BACKFILL: Celebration = { kind: 'backfill', count: 3 };

/** The same provider renderUi adds, so a rerender keeps the gate mounted (and its state) instead of remounting it. */
const gate = () => (
  <ThemeProvider name="light">
    <CelebrationGate />
  </ThemeProvider>
);
const both = () => (
  <ThemeProvider name="light">
    <RewardsIntroGate />
    <CelebrationGate />
  </ThemeProvider>
);

function reset(): void {
  useAppPopupStore.setState({
    forceUpdateChecked: true,
    forceUpdateVisible: false,
    whatsNewVisible: false,
    tabIntroVisible: false,
    newsVisible: false,
    tabIntroId: null,
  });
  usePlayerStore.setState({ status: 'idle' });
}

/** A sheet or dialog open inside the screen, on the same route. */
function OpenSheet() {
  useModalPresence(true);
  return null;
}

/** Waits out the pause after a route change, while the screen that was left closes. */
async function settleRoute() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ROUTE_SETTLE_MS + 50));
  });
}

describe('CelebrationGate', () => {
  it('waits for a sheet that is open on the same route (iOS would drop the badge and freeze the screen)', async () => {
    reset();
    markRewardsIntroSeen();
    mockSegments.value = ['(main)', '(mushaf)'];
    mockCelebration.value = null;
    const withSheet = (open: boolean) => (
      <ThemeProvider name="light">
        {open ? <OpenSheet /> : null}
        <CelebrationGate />
      </ThemeProvider>
    );
    const view = await renderUi(withSheet(true));
    mockCelebration.value = BACKFILL;
    await view.rerender(withSheet(true));
    await settleRoute();
    expect(mockDialog.props?.visible).toBe(false);

    await view.rerender(withSheet(false));
    expect(mockDialog.props?.visible).toBe(false);
    await settleRoute();
    expect(mockDialog.props?.visible).toBe(true);
    await view.unmount();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    storage.clearAll();
    markRewardsIntroSeen();
    mockSheet.props = null;
    reset();
    mockSegments.value = ['(main)', '(home)'];
    mockDiscover.tourStep = null;
    mockUpdates.isChecking = false;
    mockUpdates.isDownloading = false;
    mockUpdates.isUpdatePending = false;
    mockCelebration.value = BACKFILL;
    mockDialog.props = null;
  });

  it('shows a pending celebration on a calm route', async () => {
    await renderUi(<CelebrationGate />);

    expect(mockDialog.props?.visible).toBe(true);
    expect(mockDialog.props?.celebration).toBe(BACKFILL);
  });

  it('stays hidden with nothing to celebrate', async () => {
    mockCelebration.value = null;
    await renderUi(<CelebrationGate />);

    expect(mockDialog.props?.visible).toBe(false);
  });

  it.each([
    ['a route that is not calm', () => (mockSegments.value = ['read', '[verseKey]'])],
    ['the force-update check is unsettled', () => useAppPopupStore.setState({ forceUpdateChecked: false })],
    ['the force-update pop-up is up', () => useAppPopupStore.setState({ forceUpdateVisible: true })],
    ['«What\'s new» is up', () => useAppPopupStore.setState({ whatsNewVisible: true })],
    ['a tab intro is up', () => useAppPopupStore.setState({ tabIntroVisible: true })],
    ['the news sheet is up', () => useAppPopupStore.setState({ newsVisible: true })],
    ['the Discover tour is on a step', () => (mockDiscover.tourStep = 'home')],
    ['an OTA update is downloading', () => (mockUpdates.isDownloading = true)],
    ['a recitation is playing', () => usePlayerStore.setState({ status: 'playing' })],
  ])('waits while %s, and is not dropped', async (_, block) => {
    block();
    const view = await renderUi(<CelebrationGate />);

    expect(mockDialog.props?.visible).toBe(false);
    expect(mockFinish).not.toHaveBeenCalled();

    reset();
    mockSegments.value = ['(main)', '(home)'];
    mockDiscover.tourStep = null;
    mockUpdates.isDownloading = false;
    await act(async () => {
      view.rerender(gate());
    });
    await settleRoute();

    expect(mockDialog.props?.visible).toBe(true);
  });

  it('does not open while the player that was just closed is still being removed, then opens', async () => {
    mockSegments.value = ['player'];
    const view = await renderUi(<CelebrationGate />);

    mockSegments.value = ['(main)', '(home)'];
    await act(async () => {
      view.rerender(gate());
    });
    expect(mockDialog.props?.visible).toBe(false);
    expect(useAppPopupStore.getState().tabIntroId).toBeNull();

    await settleRoute();
    expect(mockDialog.props?.visible).toBe(true);
  });

  it('closing marks exactly the celebration shown as celebrated', async () => {
    await renderUi(<CelebrationGate />);

    await act(async () => {
      mockDialog.props?.onClose();
    });

    expect(mockFinish).toHaveBeenCalledTimes(1);
    expect(mockFinish).toHaveBeenCalledWith(BACKFILL);
  });

  it('closing with nothing pending marks nothing', async () => {
    mockCelebration.value = null;
    await renderUi(<CelebrationGate />);

    await act(async () => {
      mockDialog.props?.onClose();
    });

    expect(mockFinish).not.toHaveBeenCalled();
  });

  it('keeps the batch on screen through the exit: the content stays after the store clears it', async () => {
    const view = await renderUi(<CelebrationGate />);

    await act(async () => {
      mockDialog.props?.onClose();
    });
    mockCelebration.value = null;
    await act(async () => {
      view.rerender(gate());
    });

    expect(mockDialog.props?.visible).toBe(false);
    expect(mockDialog.props?.celebration).toBe(BACKFILL);
  });

  it('freezes the batch while the sheet is open: a batch that grows changes nothing shown, and closing marks only the frozen one', async () => {
    const view = await renderUi(<CelebrationGate />);
    const grown: Celebration = { kind: 'backfill', count: 4 };

    mockCelebration.value = grown;
    await act(async () => {
      view.rerender(gate());
    });

    expect(mockDialog.props?.visible).toBe(true);
    expect(mockDialog.props?.celebration).toBe(BACKFILL);

    await act(async () => {
      mockDialog.props?.onClose();
    });

    expect(mockFinish).toHaveBeenCalledTimes(1);
    expect(mockFinish.mock.calls[0]?.[0]).toBe(BACKFILL);
  });

  it('celebrates a badge earned while the sheet was open next, and never drops it', async () => {
    const view = await renderUi(<CelebrationGate />);
    const earnedMeanwhile: Celebration = { kind: 'backfill', count: 1 };
    // The store drops the batch that was just shown, and by then one more badge is earned.
    mockFinish.mockImplementationOnce(() => {
      mockCelebration.value = earnedMeanwhile;
    });

    await act(async () => {
      mockDialog.props?.onClose();
    });
    // Still closing: the next one waits until it has hidden.
    expect(mockDialog.props?.visible).toBe(false);
    await act(async () => {
      mockDialog.props?.onHidden?.();
    });
    await act(async () => {
      view.rerender(gate());
    });

    expect(mockDialog.props?.visible).toBe(true);
    expect(mockDialog.props?.celebration).toBe(earnedMeanwhile);
  });

  it('shows a badge on the Mushaf tab after the reader, even before the intro was seen on Home', async () => {
    storage.remove(storageKeys.rewards.introSeen);
    storage.set(storageKeys.onboardingCompleted, true);
    mockSegments.value = ['read', '[verseKey]'];
    const view = await renderUi(<CelebrationGate />);
    expect(mockDialog.props?.visible).toBe(false);

    mockSegments.value = ['(main)', '(mushaf)'];
    await act(async () => {
      view.rerender(<CelebrationGate />);
    });
    expect(mockDialog.props?.visible).toBe(true);
  });

  it('shows the rewards intro first and the celebration after it, never both at once', async () => {
    storage.remove(storageKeys.rewards.introSeen);
    storage.set(storageKeys.onboardingCompleted, true);
    const view = await renderUi(
      <>
        <RewardsIntroGate />
        <CelebrationGate />
      </>,
    );
    void view;

    expect(useAppPopupStore.getState().tabIntroId).toBe(REWARDS_INTRO_CLAIM);
    expect(mockSheet.props?.visible).toBe(true);
    expect(mockDialog.props?.visible).toBe(false);

    await act(async () => {
      mockSheet.props?.onClose();
    });
    expect(mockSheet.props?.visible).toBe(false);
    expect(mockDialog.props?.visible).toBe(false);
    await act(async () => {
      mockSheet.props?.onHidden?.();
    });
    await act(async () => {
      view.rerender(both());
    });

    expect(mockDialog.props?.visible).toBe(true);
    expect(mockDialog.props?.celebration).toBe(BACKFILL);
  });

  it('holds the pop-up slot until it has hidden, so an update notice or «What\'s new» waits for it', async () => {
    await renderUi(<CelebrationGate />);
    expect(useAppPopupStore.getState().tabIntroId).toBe(CELEBRATION_CLAIM);
    expect(useAppPopupStore.getState().tabIntroVisible).toBe(true);

    mockCelebration.value = null;
    await act(async () => {
      mockDialog.props?.onClose();
    });
    expect(useAppPopupStore.getState().tabIntroVisible).toBe(true);
    await act(async () => {
      mockDialog.props?.onHidden?.();
    });
    expect(useAppPopupStore.getState().tabIntroVisible).toBe(false);
  });

  it('stays open when a blocker appears after it opened', async () => {
    const view = await renderUi(<CelebrationGate />);
    mockUpdates.isChecking = true;
    await act(async () => {
      view.rerender(gate());
    });
    expect(mockDialog.props?.visible).toBe(true);
  });
});
