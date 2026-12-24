import { fireEvent, waitFor } from '@testing-library/react-native';
import { setUpTests } from 'react-native-reanimated';

import { storage, storageKeys } from '@/core/storage/mmkv';

import { renderUi } from '../../../../jest/render-ui';
import { RemindersScreen } from './RemindersScreen';

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), canGoBack: jest.fn(() => true), push: jest.fn(), replace: jest.fn() },
  useIsFocused: () => true,
}));

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return { ...actual, useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }) };
});

// The Azkar sessions and their live rows are not under test here: the hub shows the seasonal group whatever they hold.
jest.mock('@/features/azkar/data', () => ({
  useAzkarAvailable: jest.fn(() => false),
  useAzkarCategories: jest.fn(() => []),
}));

jest.mock('@/features/azkar/reminders/hooks', () => ({
  useNotificationsGranted: jest.fn(() => ({ granted: true, refresh: jest.fn() })),
  useHasReminderLocation: jest.fn(() => false),
}));

jest.mock('../data/live', () => ({ useAzkarReminderRows: jest.fn(() => []) }));

// The zakat row reads its date from the user database, which is not open under Jest.
jest.mock('../components/ZakatReminderRow', () => ({ ZakatReminderRow: () => null }));

// The hub reads the khatma reminders for the Azkar share; the user database is not open under Jest.
jest.mock('@/features/khatma/reminders/repository', () => ({
  ...jest.requireActual('@/features/khatma/reminders/repository'),
  listActiveKhatmaReminders: jest.fn(() => []),
}));

jest.mock('../hooks/useRecommendedPrompt', () => ({ useRecommendedPrompt: jest.fn() }));

setUpTests();

describe('RemindersScreen: seasonal group (ADR 0144)', () => {
  beforeEach(() => {
    storage.clearAll();
  });

  afterEach(() => {
    storage.clearAll();
  });

  it('shows a Night prayer, Ramadan and Eid group right after the prayer group, in the card order', async () => {
    const view = await renderUi(<RemindersScreen />);

    expect(view.getByTestId('reminders-seasonal')).toBeOnTheScreen();
    const order = ['lastThird', 'taraweeh', 'zakatFitr', 'eid'].map((key) => view.getByTestId(`prayer-reminder-${key}`));
    expect(order).toHaveLength(4);
    const ids = collectTestIds(view.toJSON());
    expect(ids.indexOf('reminders-prayer')).toBeLessThan(ids.indexOf('reminders-seasonal'));
    expect(ids.indexOf('reminders-seasonal')).toBeLessThan(ids.indexOf('reminders-daily'));
  });

  it('gives each seasonal row its caption', async () => {
    const view = await renderUi(<RemindersScreen />);

    expect(view.getByText('عند بدايته كل ليلة')).toBeOnTheScreen();
    expect(view.getByText('بعد العشاء بربع ساعة، في رمضان')).toBeOnTheScreen();
    expect(view.getByText('آخر يوم من رمضان، الساعة ٩ صباحًا')).toBeOnTheScreen();
    expect(view.getByText('قبل بداية وقتها بنصف ساعة')).toBeOnTheScreen();
  });

  it('turning a seasonal row on stores that bell only, off by default', async () => {
    const view = await renderUi(<RemindersScreen />);
    expect(storage.getBoolean(storageKeys.salah.bellEid)).toBeUndefined();

    fireEvent(view.getByTestId('prayer-reminder-eid'), 'valueChange', true);

    await waitFor(() => expect(storage.getBoolean(storageKeys.salah.bellEid)).toBe(true));
    expect(storage.getBoolean(storageKeys.salah.bellFajr)).toBeUndefined();
  });
});

type Node = { props?: { testID?: unknown }; children?: unknown };

/** The testIDs of a rendered tree in document order. */
function collectTestIds(node: unknown, out: string[] = []): string[] {
  if (Array.isArray(node)) {
    node.forEach((child) => collectTestIds(child, out));
  } else if (node && typeof node === 'object') {
    const { props, children } = node as Node;
    if (typeof props?.testID === 'string') {
      out.push(props.testID);
    }
    collectTestIds(children ?? null, out);
  }
  return out;
}
