import { act } from '@testing-library/react-native';
import { router } from 'expo-router';

import { i18n } from '@/core/i18n';
import { storage, storageKeys } from '@/core/storage/mmkv';
import { useAppPopupStore } from '@/features/whats-new/store';

import { renderUi } from '../../../../jest/render-ui';
import { hasSeenRewardsIntro } from '../intro';

import { REWARDS_INTRO_CLAIM, RewardsIntroGate } from './RewardsIntroGate';

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  useSegments: () => mockSegments.value,
}));
const mockSegments: { value: string[] } = { value: ['(main)', '(home)'] };

const mockUpdates = { isEnabled: true, isChecking: false, isDownloading: false, isUpdatePending: false };
jest.mock('expo-updates', () => ({
  get isEnabled() {
    return mockUpdates.isEnabled;
  },
  useUpdates: () => mockUpdates,
}));

const mockDiscover: { tourStep: string | null } = { tourStep: null };
jest.mock('@/features/discover/hooks/useDiscover', () => ({
  useDiscoverState: () => ({ tourStep: mockDiscover.tourStep }),
}));

// The sheet, wrapped so a test can read the props the gate gave it and call them as the sheet would.
const mockSheet: { props: { visible: boolean; onClose(): void; onOpenRewards(): void; onHidden?(): void } | null } = { props: null };
jest.mock('./RewardsIntroDialog', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  return {
    RewardsIntroDialog: (props: { visible: boolean; onClose(): void; onOpenRewards(): void; onHidden?(): void }) => {
      mockSheet.props = props;
      return createElement('RewardsIntroDialogStub', { visible: props.visible });
    },
  };
});


async function render() {
  const view = await renderUi(<RewardsIntroGate />);
  return view;
}

function resetPopups(): void {
  useAppPopupStore.setState({
    forceUpdateChecked: true,
    forceUpdateVisible: false,
    whatsNewVisible: false,
    tabIntroVisible: false,
    newsVisible: false,
    tabIntroId: null,
  });
}

describe('RewardsIntroGate', () => {
  beforeEach(async () => {
    storage.clearAll();
    storage.set(storageKeys.onboardingCompleted, true);
    jest.clearAllMocks();
    await i18n.changeLanguage('ar');
    resetPopups();
    mockSegments.value = ['(main)', '(home)'];
    mockDiscover.tourStep = null;
    mockUpdates.isChecking = false;
    mockUpdates.isDownloading = false;
    mockUpdates.isUpdatePending = false;
    mockUpdates.isEnabled = true;
    mockSheet.props = null;
  });

  it('opens on the Home tab, after onboarding, holding the tab-intro slot so the other pop-ups wait', async () => {
    await render();

    expect(mockSheet.props?.visible).toBe(true);
    expect(useAppPopupStore.getState().tabIntroId).toBe(REWARDS_INTRO_CLAIM);
    expect(useAppPopupStore.getState().tabIntroVisible).toBe(true);
  });

  it('stays closed on the other tabs and routes', async () => {
    mockSegments.value = ['(main)', '(mushaf)'];
    await render();

    expect(mockSheet.props?.visible).toBe(false);
    expect(useAppPopupStore.getState().tabIntroId).toBeNull();
  });

  it('stays closed before onboarding is complete', async () => {
    storage.remove(storageKeys.onboardingCompleted);
    await render();

    expect(mockSheet.props?.visible).toBe(false);
  });

  it.each([
    ['the force-update check is unsettled', () => useAppPopupStore.setState({ forceUpdateChecked: false })],
    ['the force-update pop-up is up', () => useAppPopupStore.setState({ forceUpdateVisible: true })],
    ['«What\'s new» is up', () => useAppPopupStore.setState({ whatsNewVisible: true })],
    ['another tab intro is up', () => useAppPopupStore.setState({ tabIntroVisible: true })],
    ['the news sheet is up', () => useAppPopupStore.setState({ newsVisible: true })],
    ['the Discover tour is on a step', () => (mockDiscover.tourStep = 'home')],
  ])('waits while %s', async (_, block) => {
    block();
    await render();

    expect(mockSheet.props?.visible).toBe(false);
    expect(useAppPopupStore.getState().tabIntroId).toBeNull();
  });

  it('waits while an OTA update is checking, downloading or ready to restart', async () => {
    mockUpdates.isDownloading = true;
    await render();

    expect(mockSheet.props?.visible).toBe(false);
  });

  it('opens once the blocker clears, and is never dropped', async () => {
    useAppPopupStore.setState({ whatsNewVisible: true });
    const view = await render();
    expect(mockSheet.props?.visible).toBe(false);

    await act(async () => {
      useAppPopupStore.setState({ whatsNewVisible: false });
    });
    await act(async () => {
      view.rerender(<RewardsIntroGate />);
    });

    expect(mockSheet.props?.visible).toBe(true);
  });

  it('closing marks the intro seen, and releases the slot only once the sheet has hidden; it never comes back', async () => {
    await render();

    await act(async () => {
      mockSheet.props?.onClose();
    });

    expect(hasSeenRewardsIntro()).toBe(true);
    expect(mockSheet.props?.visible).toBe(false);
    expect(useAppPopupStore.getState().tabIntroId).toBe(REWARDS_INTRO_CLAIM);

    await act(async () => {
      mockSheet.props?.onHidden?.();
    });
    expect(useAppPopupStore.getState().tabIntroId).toBeNull();
  });

  it('shows once: a seen intro never opens again', async () => {
    storage.set(storageKeys.rewards.introSeen, true);
    await render();

    // A seen intro renders no sheet at all.
    expect(mockSheet.props).toBeNull();
    expect(useAppPopupStore.getState().tabIntroId).toBeNull();
  });

  it('«عرض الأوسمة» closes the intro, then opens the rewards screen once it has hidden', async () => {
    await render();

    await act(async () => {
      mockSheet.props?.onOpenRewards();
    });
    expect(router.push).not.toHaveBeenCalled();
    expect(hasSeenRewardsIntro()).toBe(true);

    await act(async () => {
      mockSheet.props?.onHidden?.();
    });
    expect(router.push).toHaveBeenCalledWith('/rewards');
    expect(router.push).toHaveBeenCalledTimes(1);
  });

  it('a plain close does not open the rewards screen', async () => {
    await render();

    await act(async () => {
      mockSheet.props?.onClose();
      mockSheet.props?.onHidden?.();
    });

    expect(router.push).not.toHaveBeenCalled();
  });
});
