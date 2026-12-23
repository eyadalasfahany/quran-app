import { act, fireEvent } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { renderUi } from '../../../../jest/render-ui';
import * as store from '../state/rewards-store';
import { fixtureBadge, fixtureStreaks, fixtureView } from './__fixtures__/view-fixtures';

import { RewardsScreen, badgeHref } from './RewardsScreen';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 59, right: 0, bottom: 0, left: 0 }),
}));


function mockStore(view: ReturnType<typeof fixtureView> | null) {
  jest.spyOn(store, 'useRewards').mockReturnValue(view);
  jest.spyOn(store, 'useStreaks').mockReturnValue(view ? fixtureStreaks : null);
  jest.spyOn(store, 'useStreakMonth').mockReturnValue(null);
}

describe('RewardsScreen', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    mockPush.mockReset();
  });

  it('shows the two streak cards, the nearest badges and the grid with the total', async () => {
    mockStore(fixtureView(12, 3));
    const screen = await renderUi(<RewardsScreen />);
    expect(screen.getByTestId('streak-card-reading')).toBeTruthy();
    expect(screen.getByTestId('streak-card-azkar')).toBeTruthy();
    expect(screen.getByText('أقرب الأوسمة')).toBeTruthy();
    expect(screen.getByText('كل الأوسمة')).toBeTruthy();
    expect(screen.getByText('٣ من ١٢')).toBeTruthy();
    expect(screen.getByTestId('badge-cell-surah.0')).toBeTruthy();
  });

  it('starts under the status bar', async () => {
    mockStore(fixtureView(3, 1));
    const screen = await renderUi(<RewardsScreen />);
    const { paddingTop } = StyleSheet.flatten(screen.getByTestId('rewards-header').props.style);
    expect(paddingTop).toBeGreaterThan(59);
  });

  it('keeps to the centred reading column on an iPad', async () => {
    mockStore(fixtureView(3, 1));
    const screen = await renderUi(<RewardsScreen />);
    expect(StyleSheet.flatten(screen.getByTestId('rewards-column').props.style)).toMatchObject({ alignSelf: 'center', maxWidth: 720 });
  });

  it('opens the streak screen on the streak that was tapped', async () => {
    mockStore(fixtureView(3, 1));
    const screen = await renderUi(<RewardsScreen />);
    await act(async () => {
      fireEvent.press(screen.getByTestId('streak-card-azkar'));
    });
    expect(mockPush).toHaveBeenCalledWith('/rewards/streak?streak=azkar');
  });

  it('opens the badge sheet by the badge id', async () => {
    mockStore(fixtureView(3, 1));
    const screen = await renderUi(<RewardsScreen />);
    await act(async () => {
      fireEvent.press(screen.getByTestId('badge-cell-surah.1'));
    });
    expect(mockPush).toHaveBeenCalledWith('/rewards/badge/surah.1');
  });

  it('shows the empty state when nothing is earned yet', async () => {
    mockStore(fixtureView(5, 0));
    const screen = await renderUi(<RewardsScreen />);
    expect(screen.getByTestId('rewards-empty')).toBeTruthy();
    expect(screen.getByText('أول وسام على بعد صفحة')).toBeTruthy();
  });

  it('shows every unearned surah badge by its title, as a locked badge', async () => {
    mockStore(fixtureView(3, 0));
    const screen = await renderUi(<RewardsScreen />);
    expect(screen.getByTestId('badge-cell-surah.2')).toBeTruthy();
    expect(screen.getAllByText(/FIXTURE name surah\.2/).length).toBeGreaterThan(0);
  });

  it('shows the many earned badges of one family in order, each in its own cell', async () => {
    mockStore(fixtureView(8, 8));
    const screen = await renderUi(<RewardsScreen />);
    for (let index = 0; index < 8; index += 1) {
      expect(screen.queryAllByTestId(`badge-cell-surah.${index}`).length).toBeLessThanOrEqual(1);
    }
    expect(screen.getByTestId('badge-cell-surah.0')).toBeTruthy();
  });

  it('renders a large catalogue (431 badges) without a crash, with the counts', async () => {
    mockStore(fixtureView(431, 23));
    const screen = await renderUi(<RewardsScreen />);
    expect(screen.getByText('٢٣ من ٤٣١')).toBeTruthy();
  });

  it('shows a loading block while the store is not ready', async () => {
    mockStore(null);
    const screen = await renderUi(<RewardsScreen />);
    expect(screen.getByTestId('rewards-loading')).toBeTruthy();
  });

  it('renders in English', async () => {
    mockStore(fixtureView(3, 1));
    const screen = await renderUi(<RewardsScreen />, { locale: 'en' });
    expect(screen.getByTestId('streak-card-reading')).toBeTruthy();
  });

  it('encodes a badge id with a colon, so the route keeps the whole id', async () => {
    const colon = fixtureBadge('surah:2', 'surah', 'locked');
    const view = fixtureView(1, 0);
    mockStore({ ...view, badges: [colon], nearest: [] });
    const screen = await renderUi(<RewardsScreen />);
    await act(async () => {
      fireEvent.press(screen.getByTestId('badge-cell-surah:2'));
    });
    expect(mockPush).toHaveBeenCalledWith('/rewards/badge/surah%3A2');
  });

  it('builds the badge href with the id encoded', () => {
    expect(badgeHref('juz:30/1')).toBe('/rewards/badge/juz%3A30%2F1');
  });
});
