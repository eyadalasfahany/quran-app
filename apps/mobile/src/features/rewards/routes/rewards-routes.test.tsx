import { act, fireEvent, waitFor } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import * as store from '../state/rewards-store';
import { fixtureBadge, fixtureStreaks, fixtureView } from '../screens/__fixtures__/view-fixtures';

import StreakRoute from '../../../../app/rewards/streak';
import BadgeRoute from '../../../../app/rewards/badge/[id]';

const mockParams = jest.fn();
const mockBack = jest.fn();
const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockParams(),
  useRouter: () => ({ push: mockPush, back: mockBack, replace: jest.fn() }),
  useIsFocused: () => true,
  router: { back: () => mockBack(), canGoBack: () => true, push: jest.fn(), replace: jest.fn() },
  Stack: { Screen: () => null },
}));

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

// The sheet slides in, so until its animation ends it is hidden to the query, as on a device.
const SHOWN = { includeHiddenElements: true } as const;

function mockStore(view: ReturnType<typeof fixtureView> | null) {
  jest.spyOn(store, 'useRewards').mockReturnValue(view);
  jest.spyOn(store, 'useStreaks').mockReturnValue(view ? fixtureStreaks : null);
  jest.spyOn(store, 'useStreakMonth').mockReturnValue(null);
}

describe('rewards routes', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    mockParams.mockReset();
    mockPush.mockReset();
    mockBack.mockReset();
  });

  it('opens the Azkar streak when the param asks for it', async () => {
    mockStore(fixtureView(3, 1));
    mockParams.mockReturnValue({ streak: 'azkar' });
    const screen = await renderUi(<StreakRoute />);
    expect(screen.getByTestId('streak-segment')).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'الأذكار' }).props.accessibilityState).toMatchObject({ selected: true });
  });

  it('opens the reading streak for a bad streak value', async () => {
    mockStore(fixtureView(3, 1));
    mockParams.mockReturnValue({ streak: 'bogus' });
    const screen = await renderUi(<StreakRoute />);
    expect(screen.getByRole('tab', { name: 'القراءة' }).props.accessibilityState).toMatchObject({ selected: true });
  });

  it('opens the badge sheet for an id with a colon, decoded from the route', async () => {
    const colon = fixtureBadge('surah:2', 'surah', 'earned');
    mockStore({ ...fixtureView(1, 1), badges: [colon], nearest: [] });
    mockParams.mockReturnValue({ id: 'surah:2' });
    const screen = await renderUi(<BadgeRoute />);
    expect(screen.getByTestId('badge-detail-hero', SHOWN)).toBeTruthy();
    expect(screen.getByTestId('badge-share', SHOWN)).toBeTruthy();
  });

  it('shows only the close button for a missing badge id', async () => {
    mockStore(fixtureView(1, 0));
    mockParams.mockReturnValue({ id: undefined });
    const screen = await renderUi(<BadgeRoute />);
    expect(screen.queryByTestId('badge-detail-hero', SHOWN)).toBeNull();
    await act(async () => {
      fireEvent.press(screen.getByTestId('badge-close', SHOWN));
    });
    // The route is left once the sheet has slid away.
    await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1));
  });
});
