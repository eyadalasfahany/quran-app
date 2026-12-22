import { act, fireEvent, render } from '@testing-library/react-native';
import { router } from 'expo-router';
import type { ReactElement } from 'react';
import { I18nManager } from 'react-native';

import { i18n, type Locale } from '@/core/i18n';
import { ThemeProvider } from '@/core/theme';

import { locales } from '../../../../jest/render-ui';
import type { KhatmaPlan } from '../data/model';
import type { KhatmaView } from '../khatma-views';
import type { KhatmaReminder } from '../reminders/repository';

import { KhatmaListScreen } from './KhatmaListScreen';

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
  router: { back: jest.fn(), canGoBack: jest.fn(() => false), push: jest.fn() },
}));

const mockContent = { ready: true };
jest.mock('@/core/db/content/open', () => ({
  useContentDb: () => mockContent,
}));

const mockViews = jest.fn((): KhatmaView[] => []);
jest.mock('../hooks/useKhatmaViews', () => ({
  useKhatmaViews: () => mockViews(),
}));

type PlansQuery = { data: KhatmaPlan[]; updatedAt?: Date };
const LOADED = new Date(2026, 0, 1);
const mockActive = jest.fn((): PlansQuery => ({ data: [], updatedAt: LOADED }));
const mockCompleted = jest.fn((): PlansQuery => ({ data: [], updatedAt: LOADED }));
jest.mock('../data', () => ({
  ...jest.requireActual<typeof import('../data')>('../data'),
  useActivePlans: () => mockActive(),
  useCompletedPlans: () => mockCompleted(),
}));

const mockReminders = jest.fn((): KhatmaReminder[] => []);
jest.mock('../reminders/hooks', () => ({
  useAllKhatmaReminders: () => mockReminders(),
}));

// The form is another screen; the list only decides when to show it.
const mockFormScreen = jest.fn(() => null);
jest.mock('./KhatmaFormScreen', () => ({
  KhatmaFormScreen: () => mockFormScreen(),
}));

function planOf(overrides: Partial<KhatmaPlan>): KhatmaPlan {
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

function viewOf(plan: KhatmaPlan, upcoming: boolean): KhatmaView {
  return {
    bounds: { endPage: 604, pagesTotal: 604, startPage: 1 },
    doneToday: false,
    logs: [],
    plan,
    progress: {
      dayIndex: upcoming ? 0 : 12,
      daysLeft: 18,
      completed: false,
      loggedDates: new Set(),
      pagesLeft: 372,
      pagesRead: 232,
      pagesToday: 8,
      pagesTotal: 604,
      todayTarget: 20,
    },
    upcoming,
  };
}

const todayView = viewOf(planOf({ id: 'plan-1', name: 'ختمة التلاوة' }), false);
const upcomingView = viewOf(planOf({ id: 'plan-2', name: 'ختمة رمضان', startDate: '2027-02-08', durationDays: 29 }), true);
const completedPlan = planOf({
  completedAt: new Date(2026, 11, 2).getTime(),
  id: 'plan-3',
  name: null,
  status: 'completed',
});

function reminderOf(planId: string, clockTime: string): KhatmaReminder {
  return {
    clockTime,
    enabled: true,
    id: `reminder-${planId}`,
    notificationIds: [],
    offsetMinutes: null,
    planId,
    prayer: null,
    triggerType: 'clock',
    updatedAt: 1,
  };
}

describe('KhatmaListScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockContent.ready = true;
    mockViews.mockReturnValue([]);
    // The active plans are the ones the views are made from, unless a test says otherwise.
    mockActive.mockImplementation(() => ({ data: mockViews().map((view) => view.plan), updatedAt: LOADED }));
    mockCompleted.mockReturnValue({ data: [], updatedAt: LOADED });
    mockReminders.mockReturnValue([]);
    mockFormScreen.mockReturnValue(null);
  });

  it('draws the header with the add button that opens the form', async () => {
    mockViews.mockReturnValue([todayView]);
    const view = await renderScreen(<KhatmaListScreen />);

    expect(view.getByRole('header', { name: 'الختمات' })).toBeOnTheScreen();
    await fireEvent.press(view.getByLabelText('ختمة جديدة'));
    expect(router.push).toHaveBeenCalledWith('/khatma/form');
  });

  it('draws the today section with a card that opens the khatma', async () => {
    mockViews.mockReturnValue([todayView]);
    const view = await renderScreen(<KhatmaListScreen />);

    expect(view.getByTestId('khatma-list-today')).toBeOnTheScreen();
    expect(view.getByText('ورد اليوم')).toBeOnTheScreen();
    expect(view.getByText('ختمة التلاوة')).toBeOnTheScreen();
    expect(view.queryByTestId('khatma-list-upcoming')).toBeNull();
    expect(view.queryByTestId('khatma-list-completed')).toBeNull();

    await fireEvent.press(view.getByTestId('khatma-card-plan-1'));
    expect(router.push).toHaveBeenCalledWith('/khatma/plan-1');
  });

  it('draws the upcoming and completed rows and opens each khatma', async () => {
    mockViews.mockReturnValue([todayView, upcomingView]);
    mockCompleted.mockReturnValue({ data: [completedPlan], updatedAt: LOADED });
    const view = await renderScreen(<KhatmaListScreen />);

    expect(view.getByText('القادمة')).toBeOnTheScreen();
    expect(view.getByText('ختمة رمضان')).toBeOnTheScreen();
    expect(view.getByText(/تبدأ/)).toBeOnTheScreen();
    expect(view.getByText('المكتملة')).toBeOnTheScreen();
    expect(view.getByText('ختمة ٣٠ يومًا')).toBeOnTheScreen();
    expect(view.getByText(/اكتملت/)).toBeOnTheScreen();

    await fireEvent.press(view.getByTestId('khatma-row-plan-2'));
    expect(router.push).toHaveBeenLastCalledWith('/khatma/plan-2');
    await fireEvent.press(view.getByTestId('khatma-row-plan-3'));
    expect(router.push).toHaveBeenLastCalledWith('/khatma/plan-3');
  });

  it('draws only the sections that have items', async () => {
    mockCompleted.mockReturnValue({ data: [completedPlan], updatedAt: LOADED });
    const view = await renderScreen(<KhatmaListScreen />);

    expect(view.queryByText('ورد اليوم')).toBeNull();
    expect(view.queryByText('القادمة')).toBeNull();
    expect(view.getByText('المكتملة')).toBeOnTheScreen();
  });

  it('opens the form instead of the list when there is no khatma at all', async () => {
    const view = await renderScreen(<KhatmaListScreen />);

    expect(mockFormScreen).toHaveBeenCalled();
    expect(view.queryByText('الختمات')).toBeNull();
  });

  it('does not flash the form before the khatmas have loaded', async () => {
    mockActive.mockReturnValue({ data: [] });
    const view = await renderScreen(<KhatmaListScreen />);

    expect(mockFormScreen).not.toHaveBeenCalled();
    expect(view.getByRole('header', { name: 'الختمات' })).toBeOnTheScreen();
  });

  it('keeps the list when an active khatma cannot be drawn', async () => {
    mockActive.mockReturnValue({ data: [planOf({})], updatedAt: LOADED });
    await renderScreen(<KhatmaListScreen />);

    expect(mockFormScreen).not.toHaveBeenCalled();
  });

  it('puts the reminder of each khatma on its own card', async () => {
    mockViews.mockReturnValue([todayView]);
    mockReminders.mockReturnValue([reminderOf('plan-9', '05:00'), reminderOf('plan-1', '21:00')]);
    const view = await renderScreen(<KhatmaListScreen />);

    expect(view.getByText(/٩:٠٠/)).toBeOnTheScreen();
    expect(view.queryByText(/٥:٠٠/)).toBeNull();
  });

  it('shows nothing under the header while the content database is not ready', async () => {
    mockContent.ready = false;
    const view = await renderScreen(<KhatmaListScreen />);

    expect(mockFormScreen).not.toHaveBeenCalled();
    expect(view.getByRole('header', { name: 'الختمات' })).toBeOnTheScreen();
    expect(view.queryByTestId('khatma-list-today')).toBeNull();
  });

  it.each(locales)('renders under %s', async (locale) => {
    mockViews.mockReturnValue([todayView]);
    const view = await renderScreen(<KhatmaListScreen />, { locale });

    expect(view.getByTestId('khatma-card-plan-1')).toBeOnTheScreen();
  });
});
