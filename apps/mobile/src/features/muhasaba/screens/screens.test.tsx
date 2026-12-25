import { act, fireEvent } from '@testing-library/react-native';
import { router } from 'expo-router';

import { renderUi } from '../../../../jest/render-ui';
import type { SqlExecutor } from '@/core/db/sql-executor';
import { storage, storageKeys } from '@/core/storage/mmkv';
import { markActivity } from '@/features/rewards/data/activity-repository';

import { MuhasabaHomeSection } from '../components/MuhasabaHomeSection';
import { marksBetween, setMark } from '../data/repository';
import { MuhasabaScreen } from './MuhasabaScreen';
import { MuhasabaSetupScreen } from './MuhasabaSetupScreen';
import { MuhasabaWeekScreen } from './MuhasabaWeekScreen';

let mockDb: SqlExecutor;
let mockParams: { date?: string } = {};

jest.mock('@/core/db/user/open', () => ({
  ...jest.requireActual<typeof import('@/core/db/user/open')>('@/core/db/user/open'),
  openUserDb: () => ({ executor: mockDb }),
}));
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }),
}));
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
    useLocalSearchParams: () => mockParams,
  };
});
jest.mock('@/features/azkar/data', () => ({ useAzkarAvailable: () => true, useSessionCategoryProgress: () => [{ id: 'morning', title: 'أذكار الصباح', done: 0, total: 3 }] }));
jest.mock('@/features/duas/data/hooks', () => ({ useDuasAvailable: () => true }));
jest.mock('@/features/salah/hooks', () => ({ usePrayerLocation: () => ({ coords: null }) }));

// Friday 25 December 2026, 10:00 on the phone.
const FRIDAY = new Date(2026, 11, 25, 10);

describe('the muhasaba screens', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: FRIDAY });
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mockDb = require('../../../../jest/azkar-test-db').openAzkarUserDb().executor;
    mockParams = {};
    storage.remove(storageKeys.muhasaba);
    jest.mocked(router.push).mockClear();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('opens Friday on its own deeds and the first prayer', async () => {
    const view = await renderUi(<MuhasabaScreen />);
    expect(view.getByText('يوم الجمعة')).toBeOnTheScreen();
    expect(view.getByText('سُنّة الظهر القبلية لا تظهر اليوم، وتظهر أعمال الجمعة')).toBeOnTheScreen();
    expect(view.getByTestId('muhasaba-item-friday-ghusl')).toBeOnTheScreen();
    expect(view.getByTestId('muhasaba-item-fajr')).toBeOnTheScreen();
    expect(view.queryByTestId('muhasaba-item-dhuhr')).toBeNull();
  });

  it('saves a tick on its day and shows it at once, and takes it back', async () => {
    const view = await renderUi(<MuhasabaScreen />);
    await fireEvent.press(view.getByTestId('muhasaba-item-friday-ghusl'));
    expect(marksBetween('2026-12-25', '2026-12-25').get('2026-12-25')).toEqual(new Map([['friday-ghusl', true]]));
    expect(view.getByTestId('muhasaba-item-friday-ghusl').props.accessibilityState).toEqual({ checked: true });
    expect(view.getByText('عمل واحد من ٣٩')).toBeOnTheScreen();
    await fireEvent.press(view.getByTestId('muhasaba-item-friday-ghusl'));
    expect(view.getByTestId('muhasaba-item-friday-ghusl').props.accessibilityState).toEqual({ checked: false });
  });

  it('ticks what the app recorded, and the person can untick it', async () => {
    markActivity('azkar_session:morning', { db: mockDb, now: () => FRIDAY.getTime() });
    const view = await renderUi(<MuhasabaScreen />);
    const row = () => view.getByTestId('muhasaba-item-morning-dhikr');
    expect(row().props.accessibilityLabel).toBe('أذكار الصباح، أتممتها في الأذكار');
    await fireEvent.press(row());
    expect(row().props.accessibilityState).toEqual({ checked: false });
  });

  it('opens Surat al-Kahf and the Azkar from their deeds today, and not on a day gone by', async () => {
    const view = await renderUi(<MuhasabaScreen />);
    await fireEvent.press(view.getByTestId('muhasaba-item-surat-al-kahf-action'));
    await fireEvent.press(view.getByTestId('muhasaba-item-morning-dhikr-action'));
    expect(jest.mocked(router.push).mock.calls).toEqual([['/read/18:1'], ['/azkar/read/morning']]);
    await fireEvent.press(view.getByTestId('muhasaba-days-2026-12-24'));
    expect(view.getByText('يوم الخميس')).toBeOnTheScreen();
    expect(view.queryByTestId('muhasaba-friday')).toBeNull();
    expect(view.getByTestId('muhasaba-item-morning-dhikr')).toBeOnTheScreen();
    expect(view.queryByTestId('muhasaba-item-morning-dhikr-action')).toBeNull();
  });

  it('turns to the new day at Fajr while it is open', async () => {
    jest.setSystemTime(new Date(2026, 11, 26, 3, 59, 30));
    const view = await renderUi(<MuhasabaScreen />);
    expect(view.getByText('يوم الجمعة')).toBeOnTheScreen();
    await act(async () => {
      jest.advanceTimersByTime(60_000);
    });
    expect(view.getByText('يوم السبت')).toBeOnTheScreen();
  });

  it('opens the day of the link, and today for a day to come or a broken one', async () => {
    for (const [date, title] of [['2026-12-14', 'يوم الاثنين'], ['2027-01-02', 'يوم الجمعة'], ['x', 'يوم الجمعة']] as const) {
      mockParams = { date };
      const view = await renderUi(<MuhasabaScreen />);
      expect(view.getByText(title)).toBeOnTheScreen();
      await view.unmount();
    }
  });

  it('asks once for the table, and the women’s one names the prayers without the congregation', async () => {
    const view = await renderUi(<MuhasabaScreen />);
    await fireEvent.press(view.getByTestId('muhasaba-table-women'));
    expect(view.queryByTestId('muhasaba-table')).toBeNull();
    expect(view.getByText('صلاة الفجر')).toBeOnTheScreen();
    expect(view.queryByTestId('muhasaba-item-friday-early-mosque')).toBeNull();
  });

  it('shows the week back to the first one kept, and opens a day', async () => {
    setMark('2026-12-15', 'fajr', true);
    const view = await renderUi(<MuhasabaWeekScreen />);
    expect(view.getByTestId('muhasaba-week-next').props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(view.getByTestId('muhasaba-week-previous'));
    expect(view.getByTestId('muhasaba-week-previous').props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(view.getByTestId('muhasaba-week-2026-12-15'));
    expect(router.push).toHaveBeenCalledWith('/muhasaba?date=2026-12-15');
  });

  it('keeps the excuse to the women’s table, and counts the azkar alone in it', async () => {
    const setup = await renderUi(<MuhasabaSetupScreen />);
    expect(setup.queryByTestId('muhasaba-setup-excuse')).toBeNull();
    await fireEvent.press(setup.getByTestId('muhasaba-setup-table-women'));
    await fireEvent(setup.getByTestId('muhasaba-setup-excuse'), 'valueChange', true);
    await setup.unmount();
    const view = await renderUi(<MuhasabaScreen />);
    expect(view.getByText('العذر الشرعي · الأذكار فقط، ٠ من ٩')).toBeOnTheScreen();
    expect(view.queryByTestId('muhasaba-friday')).toBeNull();
  });

  it('holds the reminders of the daily goals', async () => {
    const view = await renderUi(<MuhasabaSetupScreen />);
    await fireEvent.press(view.getByTestId('muhasaba-reminders-prayers'));
    await fireEvent.press(view.getByTestId('muhasaba-reminders-morning'));
    await fireEvent.press(view.getByTestId('muhasaba-reminders-hub'));
    expect(jest.mocked(router.push).mock.calls).toEqual([['/salah'], ['/azkar/reminders?category=morning'], ['/reminders']]);
    expect(view.getByTestId('daily-reminder-toggle')).toBeOnTheScreen();
  });

  it('has a row on Home until it is taken off', async () => {
    const home = await renderUi(<MuhasabaHomeSection />);
    await fireEvent.press(home.getByRole('button', { name: 'محاسبة اليوم، ٠ من ٣٩' }));
    expect(router.push).toHaveBeenCalledWith('/muhasaba');
    await home.unmount();
    const setup = await renderUi(<MuhasabaSetupScreen />);
    await fireEvent(setup.getByTestId('muhasaba-setup-home'), 'valueChange', false);
    await setup.unmount();
    expect((await renderUi(<MuhasabaHomeSection />)).queryByTestId('home-muhasaba')).toBeNull();
  });

  it('keeps Home open when the personal database cannot be read', async () => {
    mockDb = { all: () => { throw new Error('no such table'); }, get: () => { throw new Error('no such table'); }, run: () => { throw new Error('no such table'); } } as unknown as SqlExecutor;
    const home = await renderUi(<MuhasabaHomeSection />);
    expect(home.getByRole('button', { name: 'محاسبة اليوم، ٠ من ٣٩' })).toBeOnTheScreen();
  });
});
