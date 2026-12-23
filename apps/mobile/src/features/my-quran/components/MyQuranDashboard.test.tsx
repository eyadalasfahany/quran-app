import { act, fireEvent } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { locales, renderUi } from '../../../../jest/render-ui';
import { resetWindowSize, setWindowSize } from '../../../../jest/window-size';
import { MyQuranDashboard, type MyQuranDashboardProps } from './MyQuranDashboard';

// The dashboard reads activity from an empty in-memory user database: the first-use state.
jest.mock('@/core/db/user/open', () => ({
  ...jest.requireActual<typeof import('@/core/db/user/open')>('@/core/db/user/open'),
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  openUserDb: () => ({ executor: require('../../../../jest/azkar-test-db').openAzkarUserDb().executor }),
}));

jest.mock('@/features/home/hooks/useHomeWird', () => ({ useHomeWird: () => null }));

jest.mock('expo-router', () => ({ useFocusEffect: () => undefined }));

/** A press inside an awaited act, so the screen settles before the next step. */
async function press(element: unknown) {
  await act(async () => {
    fireEvent.press(element as Parameters<typeof fireEvent.press>[0]);
  });
}

function handlers(): MyQuranDashboardProps {
  return {
    onOpenStreak: jest.fn(),
    onOpenRewards: jest.fn(),
    onOpenQuiz: jest.fn(),
    onOpenKhatma: jest.fn(),
    onOpenMushaf: jest.fn(),
    onOpenActivity: jest.fn(),
  };
}

describe('MyQuranDashboard', () => {
  afterEach(() => {
    resetWindowSize();
  });

  it.each(locales)('draws today, the tiles, the period and the rest of the app (%s)', async (locale) => {
    const view = await renderUi(<MyQuranDashboard {...handlers()} />, { locale });
    expect(await view.findByTestId('today-card')).toBeOnTheScreen();
    expect(view.getByTestId('dashboard-tiles')).toBeOnTheScreen();
    expect(view.getByTestId('period-picker')).toBeOnTheScreen();
    expect(view.getByTestId('other-activity')).toBeOnTheScreen();
  });

  it('routes the streak, the tiles and each other row', async () => {
    const h = handlers();
    const view = await renderUi(<MyQuranDashboard {...h} />);
    await view.findByTestId('today-card');

    await press(view.getByTestId('today-card-streak'));
    await press(view.getByTestId('dashboard-tiles-badges'));
    await press(view.getByTestId('dashboard-tiles-khatma'));
    await press(view.getByTestId('other-activity-duas'));

    expect(h.onOpenStreak).toHaveBeenCalledTimes(1);
    expect(h.onOpenRewards).toHaveBeenCalledTimes(1);
    expect(h.onOpenKhatma).toHaveBeenCalledTimes(1);
    expect(h.onOpenActivity).toHaveBeenCalledWith('duas');
  });

  it('keeps one column on a compact window', async () => {
    const view = await renderUi(<MyQuranDashboard {...handlers()} />);
    await view.findByTestId('today-card');
    expect(view.getByTestId('my-quran-dashboard').props.style).toEqual(expect.not.objectContaining({ flexDirection: 'row' }));
  });

  it('keeps one scrolling column on an expanded iPad window, capped at 960 and centred', async () => {
    setWindowSize(1024, 1366);
    const view = await renderUi(<MyQuranDashboard {...handlers()} />);
    expect(await view.findByTestId('today-card')).toBeOnTheScreen();
    const style = StyleSheet.flatten(view.getByTestId('my-quran-dashboard').props.style);
    expect(style.flexDirection).not.toBe('row');
    expect(style).toMatchObject({ alignSelf: 'center', maxWidth: 960 });
  });

  it('keeps one column in an iPad split narrower than the reading column', async () => {
    setWindowSize(678, 1024);
    const view = await renderUi(<MyQuranDashboard {...handlers()} />);
    await view.findByTestId('today-card');
    expect(view.getByTestId('my-quran-dashboard').props.style).toEqual(expect.not.objectContaining({ flexDirection: 'row' }));
  });
});
