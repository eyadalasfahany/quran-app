import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { storage, storageKeys } from '@/core/storage/mmkv';
import { useAppPopupStore } from '@/features/whats-new/store';

import { renderUi } from '../../../../jest/render-ui';
import { chooseNews } from '../choose';
import { usePhonePermission } from '../hooks/use-phone-permission';

import { NewsSheetGate } from './NewsSheetGate';

const mockSegments = jest.fn(() => ['(main)']);
jest.mock('expo-router', () => ({ ...jest.requireActual('expo-router'), useSegments: () => mockSegments() }));
jest.mock('@/features/discover/hooks/useDiscover', () => ({ useDiscoverState: () => ({ tourStep: null }) }));
jest.mock('../choose', () => ({ chooseNews: jest.fn(() => Promise.resolve(true)) }));
jest.mock('../hooks/use-phone-permission', () => ({ usePhonePermission: jest.fn() }));

const permission = usePhonePermission as jest.Mock;
const QUESTION = 'هل تريد أن تصلك أخبار طيبة وجديدها؟';
const INSETS = { top: 0, left: 0, right: 0, bottom: 0 };

function gate() {
  return renderUi(
    <SafeAreaProvider initialMetrics={{ frame: { height: 844, width: 390, x: 0, y: 0 }, insets: INSETS }}>
      <NewsSheetGate />
    </SafeAreaProvider>,
  );
}

const IDLE = {
  forceUpdateChecked: true,
  forceUpdateVisible: false,
  whatsNewVisible: false,
  whatsNewStatus: 'idle' as const,
  tabIntroId: null,
  tabIntroVisible: false,
  newsVisible: false,
  newsOpen: false,
};

describe('NewsSheetGate', () => {
  beforeEach(() => {
    storage.clearAll();
    jest.clearAllMocks();
    mockSegments.mockReturnValue(['(main)']);
    permission.mockReturnValue('undetermined');
    useAppPopupStore.setState(IDLE);
    // A reader who finished onboarding before this start is eligible.
    storage.set(storageKeys.onboardingCompleted, true);
  });

  it('shows the sheet once on a tab, marks it asked and claims the popup slot', async () => {
    const view = await gate();

    await waitFor(() => expect(view.getByRole('header', { name: QUESTION })).toBeOnTheScreen());
    expect(storage.getBoolean(storageKeys.news.asked)).toBe(true);
    expect(useAppPopupStore.getState().newsVisible).toBe(true);
  });

  it('is not shown in the first session after a new install', async () => {
    storage.remove(storageKeys.onboardingCompleted);
    const view = await gate();

    await act(async () => undefined);
    expect(view.queryByRole('header', { name: QUESTION })).toBeNull();
    expect(storage.getBoolean(storageKeys.news.asked)).toBeFalsy();
  });

  it('is shown to an existing reader who updates, at once', async () => {
    storage.remove(storageKeys.onboardingCompleted);
    storage.set(storageKeys.readerLastVerseKey, '2:255');
    const view = await gate();

    await waitFor(() => expect(view.getByRole('header', { name: QUESTION })).toBeOnTheScreen());
  });

  it('is not shown outside the five tabs', async () => {
    mockSegments.mockReturnValue(['(onboarding)'] as never);
    const view = await gate();

    await act(async () => undefined);
    expect(view.queryByRole('header', { name: QUESTION })).toBeNull();
  });

  it.each([
    ['the phone permission is blocked', () => permission.mockReturnValue('denied')],
    ['the reader already agreed', () => storage.set(storageKeys.news.enabled, true)],
    ['the sheet was already asked', () => storage.set(storageKeys.news.asked, true)],
    ['the permission is still being read', () => permission.mockReturnValue(null)],
  ])('is not shown when %s', async (_, arrange) => {
    arrange();
    const view = await gate();

    await act(async () => undefined);
    expect(view.queryByRole('header', { name: QUESTION })).toBeNull();
  });

  it('waits while «What\'s new» is still checking or due, and shows when it is idle', async () => {
    useAppPopupStore.setState({ whatsNewStatus: 'waiting' });
    const view = await gate();
    await act(async () => undefined);
    expect(view.queryByRole('header', { name: QUESTION })).toBeNull();

    await act(async () => {
      useAppPopupStore.setState({ whatsNewStatus: 'idle' });
    });
    await waitFor(() => expect(view.getByRole('header', { name: QUESTION })).toBeOnTheScreen());
  });

  it.each([
    ['the force-update pop-up is up', { forceUpdateVisible: true }],
    ['a tab intro is up', { tabIntroId: 'home' }],
    ['«What\'s new» was shown this session', { whatsNewStatus: 'shown' as const }],
  ])('is not shown while %s', async (_, state) => {
    useAppPopupStore.setState(state);
    const view = await gate();

    await act(async () => undefined);
    expect(view.queryByRole('header', { name: QUESTION })).toBeNull();
  });

  it('makes a tab intro wait while it is up', async () => {
    const view = await gate();
    await waitFor(() => expect(view.getByRole('header', { name: QUESTION })).toBeOnTheScreen());

    expect(useAppPopupStore.getState().claimTabIntro('home')).toBe(false);
  });

  it('un-marks the sheet when an update pop-up takes over before an answer, and does not show it again this session', async () => {
    const view = await gate();
    await waitFor(() => expect(view.getByRole('header', { name: QUESTION })).toBeOnTheScreen());

    await act(async () => {
      useAppPopupStore.setState({ forceUpdateVisible: true });
    });

    await waitFor(() => expect(view.queryByRole('header', { name: QUESTION })).toBeNull());
    expect(storage.getBoolean(storageKeys.news.asked)).toBeFalsy();

    await act(async () => {
      useAppPopupStore.setState({ forceUpdateVisible: false });
    });
    await act(async () => undefined);
    expect(view.queryByRole('header', { name: QUESTION })).toBeNull();
  });

  // Interaction tests last: a press leaves a pending update that the next render would trip over (see NewsSheet.test.tsx).
  it('answering no keeps the sheet asked and releases the popup slot when it has hidden', async () => {
    const view = await gate();
    await waitFor(() => expect(view.getByRole('header', { name: QUESTION })).toBeOnTheScreen());

    fireEvent.press(view.getByRole('button', { name: 'لا، شكرًا' }));
    await waitFor(() => expect(view.queryByRole('header', { name: QUESTION })).toBeNull());

    expect(chooseNews).not.toHaveBeenCalled();
    expect(storage.getBoolean(storageKeys.news.asked)).toBe(true);
  });

  it('answering yes asks through the choice once, even on a second quick tap', async () => {
    const view = await gate();
    await waitFor(() => expect(view.getByRole('header', { name: QUESTION })).toBeOnTheScreen());

    fireEvent.press(view.getByRole('button', { name: 'نعم' }));
    fireEvent.press(view.getByRole('button', { name: 'نعم' }));

    expect(chooseNews).toHaveBeenCalledTimes(1);
    expect(chooseNews).toHaveBeenCalledWith(true);
  });
});
