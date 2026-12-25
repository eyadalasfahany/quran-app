import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import type { ReactElement } from 'react';
import { I18nManager, Platform } from 'react-native';

import { i18n, type Locale } from '@/core/i18n';
import { ThemeProvider } from '@/core/theme';
import { syncDailyReminder } from '@/features/notifications/reminder-service';

import { endPlan } from '../data';
import type { KhatmaPlan } from '../data/model';
import type { KhatmaView } from '../khatma-views';
import { markKhatmaPosition } from '../mark-position';
import { resyncKhatmaReminders } from '../reminders/resync';

import { KhatmaDetailsScreen } from './KhatmaDetailsScreen';

/** Renders under a locale. The switch runs inside act, so every render in a file draws (renderUi does not). */
async function renderScreen(ui: ReactElement, { locale = 'ar' }: { locale?: Locale } = {}) {
  I18nManager.isRTL = locale === 'ar';
  await act(async () => {
    await i18n.changeLanguage(locale);
  });
  return render(<ThemeProvider name="light">{ui}</ThemeProvider>);
}

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return {
    ...actual,
    useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }),
  };
});

jest.mock('expo-router', () => ({
  Redirect: ({ href }: { href: string }) => {
    const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
    return <Text testID="redirect">{href}</Text>;
  },
  router: { back: jest.fn(), canGoBack: jest.fn(() => false), push: jest.fn(), replace: jest.fn() },
}));

jest.mock('@/core/db/content/open', () => ({
  openContentDb: () => ({ executor: {} }),
  useContentDb: () => ({ error: null, ready: true }),
}));

jest.mock('@/features/reader/data/verses', () => ({
  idToVerseKey: () => '2:255',
}));

jest.mock('@/features/notifications/reminder-service', () => ({
  syncDailyReminder: jest.fn(async () => undefined),
}));

// The range and wird resolution read the content database; the screen only composes their answers.
jest.mock('../khatma-range', () => ({
  ...jest.requireActual<typeof import('../khatma-range')>('../khatma-range'),
  rangeLabel: () => 'المصحف كاملًا',
  versePlace: (_executor: unknown, verseId: number) => `آية ${verseId}`,
}));

jest.mock('../wird-range', () => ({
  resolveWirdRange: () => ({ ayahCount: 173, from: { id: 29, page: 2 }, to: { id: 78, page: 12 } }),
}));

// The position write is covered in its own suite; here the screen's call is what matters.
jest.mock('../mark-position', () => ({
  markKhatmaPosition: jest.fn(() => ({ completed: false, logged: true })),
}));

jest.mock('../components/LiveKhatmaReminders', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { LiveKhatmaReminders: ({ planId }: { planId: string }) => <View testID={`reminders-${planId}`} /> };
});
jest.mock('../reminders/resync', () => ({ resyncKhatmaReminders: jest.fn(async () => undefined) }));

const mockViews = jest.fn((): KhatmaView[] => []);
jest.mock('../hooks/useKhatmaViews', () => ({
  useKhatmaViews: () => mockViews(),
}));

const mockPlan = jest.fn((): { data: KhatmaPlan[]; updatedAt?: Date } => ({ data: [] }));
jest.mock('../data', () => ({
  ...jest.requireActual<typeof import('../data')>('../data'),
  endPlan: jest.fn(),
  usePlan: () => mockPlan(),
}));

function planOf(overrides: Partial<KhatmaPlan> = {}): KhatmaPlan {
  return {
    clientUpdatedAt: 1,
    completedAt: null,
    durationDays: 30,
    endVerseId: 6236,
    id: 'plan-1',
    name: 'ختمة التلاوة',
    startDate: '2026-01-01',
    startVerseId: 1,
    status: 'active',
    type: 'tilawah',
    ...overrides,
  };
}

function activeView(upcoming: boolean, plan: KhatmaPlan = planOf()): KhatmaView {
  return {
    bounds: { endPage: 604, pagesTotal: 604, startPage: 1 },
    doneToday: false,
    logs: [{ clientUpdatedAt: 1, date: '2026-01-11', id: 'log-1', lastVerseId: 255, pagesRead: 8, planId: plan.id }],
    plan,
    progress: {
      completed: false,
      dayIndex: upcoming ? 0 : 12,
      daysLeft: 18,
      loggedDates: new Set(['2026-01-11']),
      pagesLeft: 372,
      pagesRead: 232,
      pagesToday: 8,
      pagesTotal: 604,
      todayTarget: 20,
    },
    upcoming,
  };
}

describe('KhatmaDetailsScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockViews.mockReturnValue([]);
    mockPlan.mockReturnValue({ data: [] });
  });

  it('draws an active, started khatma with its wird, progress, edit, end and continue', async () => {
    mockViews.mockReturnValue([activeView(false)]);
    const view = await renderScreen(<KhatmaDetailsScreen planId="plan-1" />);

    expect(view.getByRole('header', { name: 'ختمة التلاوة' })).toBeOnTheScreen();
    expect(view.getByText('تلاوة')).toBeOnTheScreen();
    expect(view.getByText('المصحف كاملًا')).toBeOnTheScreen();
    expect(view.getByTestId('khatma-details-scroll')).toHaveProp('showsVerticalScrollIndicator', false);
    expect(view.getByTestId('khatma-daily-wird')).toBeOnTheScreen();
    expect(view.getByTestId('khatma-progress-grid')).toBeOnTheScreen();
    // Today's bar: 8 of 20 pages.
    expect(view.getByTestId('v2-progress-bar-fill')).toHaveStyle({ width: '40%' });
    expect(view.getByTestId('reminders-plan-1')).toBeOnTheScreen();
    expect(view.getByText('قرأت اليوم ٨ من ٢٠ صفحة')).toBeOnTheScreen();
    expect(view.getByText('٢٣٢ من ٦٠٤')).toBeOnTheScreen();
    expect(view.getByText('إنهاء الختمة')).toBeOnTheScreen();

    await fireEvent.press(view.getByLabelText('تعديل الختمة'));
    expect(router.push).toHaveBeenLastCalledWith('/khatma/form?id=plan-1');

    await fireEvent.press(view.getByText('تابع القراءة'));
    expect(router.push).toHaveBeenLastCalledWith('/read/2:255?place=1&khatma=plan-1');
  });

  it('opens the list for a khatma that is not stored, but only once the lookup has finished', async () => {
    const loading = await renderScreen(<KhatmaDetailsScreen planId="gone" />);
    expect(loading.queryByTestId('redirect')).toBeNull();

    mockPlan.mockReturnValue({ data: [], updatedAt: new Date() });
    const view = await renderScreen(<KhatmaDetailsScreen planId="gone" />);
    expect(view.getByTestId('redirect')).toHaveTextContent('/khatma');
  });

  it('ends the khatma after confirmation, reschedules the reminder and goes back once the dialog has left', async () => {
    const platform = jest.replaceProperty(Platform, 'OS', 'android');
    mockViews.mockReturnValue([activeView(false)]);
    (router.canGoBack as jest.Mock).mockReturnValueOnce(true);
    const view = await renderScreen(<KhatmaDetailsScreen planId="plan-1" />);

    await fireEvent.press(view.getByText('إنهاء الختمة'));
    expect(view.getByText('إنهاء الختمة؟')).toBeOnTheScreen();
    expect(endPlan).not.toHaveBeenCalled();

    await fireEvent.press(view.getByText('إنهاء'));
    expect(endPlan).toHaveBeenCalledWith('plan-1', 'abandoned');
    expect(syncDailyReminder).toHaveBeenCalled();
    expect(resyncKhatmaReminders).toHaveBeenCalled();
    await waitFor(() => expect(router.back).toHaveBeenCalledTimes(1));
    expect(view.queryByText('إنهاء الختمة؟')).toBeNull();
    platform.restore();
  });

  it('shows the start date and the end action, without the wird or continue, for an upcoming khatma', async () => {
    mockViews.mockReturnValue([activeView(true)]);
    const view = await renderScreen(<KhatmaDetailsScreen planId="plan-1" />);

    expect(view.getByTestId('khatma-details-starts-on')).toHaveTextContent(/تبدأ/);
    expect(view.queryByTestId('khatma-daily-wird')).toBeNull();
    expect(view.queryByTestId('khatma-progress-grid')).toBeNull();
    expect(view.queryByText('تابع القراءة')).toBeNull();
    expect(view.getByText('إنهاء الختمة')).toBeOnTheScreen();
  });

  it('shows a completed khatma as a summary, with no edit, end or continue', async () => {
    const completed = planOf({ completedAt: new Date(2026, 11, 2).getTime(), status: 'completed' });
    mockPlan.mockReturnValue({ data: [completed] });
    const view = await renderScreen(<KhatmaDetailsScreen planId="plan-1" />);

    expect(view.getByTestId('khatma-details-completed-on')).toHaveTextContent(/اكتملت/);
    expect(view.queryByLabelText('تعديل الختمة')).toBeNull();
    expect(view.queryByText('إنهاء الختمة')).toBeNull();
    expect(view.queryByText('تابع القراءة')).toBeNull();
    expect(view.queryByTestId('khatma-daily-wird')).toBeNull();
  });

  it('shows an abandoned khatma with no date line and no actions', async () => {
    mockPlan.mockReturnValue({ data: [planOf({ status: 'abandoned' })] });
    const view = await renderScreen(<KhatmaDetailsScreen planId="plan-1" />);

    expect(view.getByRole('header', { name: 'ختمة التلاوة' })).toBeOnTheScreen();
    expect(view.queryByTestId('khatma-details-completed-on')).toBeNull();
    expect(view.queryByTestId('khatma-details-starts-on')).toBeNull();
    expect(view.queryByText('إنهاء الختمة')).toBeNull();
  });

  it('renders only the header for an id that does not exist', async () => {
    const view = await renderScreen(<KhatmaDetailsScreen planId="missing" />);

    expect(view.getByRole('header')).toBeOnTheScreen();
    expect(view.queryByText('إنهاء الختمة')).toBeNull();
    expect(view.queryByTestId('khatma-daily-wird')).toBeNull();
  });
});

describe('KhatmaDetailsScreen marking today’s wird by hand', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPlan.mockReturnValue({ data: [] });
  });

  it('offers the mark for a started khatma whose wird is not done today', async () => {
    mockViews.mockReturnValue([activeView(false)]);
    const view = await renderScreen(<KhatmaDetailsScreen planId="plan-1" />);
    expect(view.getByTestId('khatma-details-mark-wird')).toHaveTextContent('قرأتُ ورد اليوم');
  });

  it('hides the mark when today is already done', async () => {
    mockViews.mockReturnValue([{ ...activeView(false), doneToday: true }]);
    const view = await renderScreen(<KhatmaDetailsScreen planId="plan-1" />);
    expect(view.queryByTestId('khatma-details-mark-wird')).toBeNull();
  });

  it('hides the mark for an upcoming khatma', async () => {
    mockViews.mockReturnValue([activeView(true)]);
    const view = await renderScreen(<KhatmaDetailsScreen planId="plan-1" />);
    expect(view.queryByTestId('khatma-details-mark-wird')).toBeNull();
  });

  it('hides the mark for a khatma that has ended', async () => {
    mockViews.mockReturnValue([]);
    const completed = planOf({ completedAt: new Date(2026, 11, 2).getTime(), status: 'completed' });
    mockPlan.mockReturnValue({ data: [completed] });
    const view = await renderScreen(<KhatmaDetailsScreen planId="plan-1" />);
    expect(view.queryByTestId('khatma-details-mark-wird')).toBeNull();
  });

  it('records the wird on confirm, with the pages the dialog named, and reschedules the reminder', async () => {
    mockViews.mockReturnValue([activeView(false)]);
    const view = await renderScreen(<KhatmaDetailsScreen planId="plan-1" />);

    await fireEvent.press(view.getByTestId('khatma-details-mark-wird'));
    expect(view.getByText('تسجيل ورد اليوم؟')).toBeOnTheScreen();
    expect(view.getByText('سيُسجَّل أنك قرأت من آية 29 إلى آية 78، ولا يمكن التراجع عن ذلك.')).toBeOnTheScreen();
    expect(markKhatmaPosition).not.toHaveBeenCalled();

    await fireEvent.press(view.getByText('تسجيل'));
    expect(markKhatmaPosition).toHaveBeenCalledTimes(1);
    expect(markKhatmaPosition).toHaveBeenCalledWith({ page: 12, plan: activeView(false).plan, verseId: 78 });
    expect(syncDailyReminder).toHaveBeenCalled();
  });

  it('changes nothing when the dialog is cancelled', async () => {
    mockViews.mockReturnValue([activeView(false)]);
    const view = await renderScreen(<KhatmaDetailsScreen planId="plan-1" />);

    await fireEvent.press(view.getByTestId('khatma-details-mark-wird'));
    await fireEvent.press(view.getByText('إلغاء'));
    expect(markKhatmaPosition).not.toHaveBeenCalled();
    expect(syncDailyReminder).not.toHaveBeenCalled();
  });

  it('warns that the last wird completes the khatma when it reaches the plan’s end verse', async () => {
    mockViews.mockReturnValue([activeView(false, planOf({ endVerseId: 78 }))]);
    const view = await renderScreen(<KhatmaDetailsScreen planId="plan-1" />);

    await fireEvent.press(view.getByTestId('khatma-details-mark-wird'));
    expect(view.getByText('هذا آخر ورد في الختمة، وتسجيله يُتمّها. لا يمكن التراجع عن ذلك.')).toBeOnTheScreen();
    await fireEvent.press(view.getByText('تسجيل'));
    expect(markKhatmaPosition).toHaveBeenCalledWith(expect.objectContaining({ verseId: 78 }));
  });

  it('shows the English wording in English', async () => {
    mockViews.mockReturnValue([activeView(false)]);
    const view = await renderScreen(<KhatmaDetailsScreen planId="plan-1" />, { locale: 'en' });

    await fireEvent.press(view.getByTestId('khatma-details-mark-wird'));
    expect(view.getByText("Record today's portion?")).toBeOnTheScreen();
    expect(view.getByText("This records that you read from آية 29 to آية 78. It can't be undone.")).toBeOnTheScreen();
    await fireEvent.press(view.getByText('Record'));
    expect(markKhatmaPosition).toHaveBeenCalledWith(expect.objectContaining({ verseId: 78, page: 12 }));
  });
});
