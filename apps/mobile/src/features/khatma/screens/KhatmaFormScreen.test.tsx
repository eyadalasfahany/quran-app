import { act, fireEvent } from '@testing-library/react-native';
import { router } from 'expo-router';

import { addDays, createPlan, toLocalDateString, updatePlan, type KhatmaLog, type KhatmaPlan } from '@/features/khatma/data';
import { syncDailyReminder } from '@/features/notifications/reminder-service';

import { renderUi } from '../../../../jest/render-ui';
import { saveKhatmaReminders } from '../reminders/repository';
import { resyncKhatmaReminders } from '../reminders/resync';

import { KhatmaFormScreen } from './KhatmaFormScreen';

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return { ...actual, useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }) };
});

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), canGoBack: jest.fn(() => true), push: jest.fn(), replace: jest.fn() },
}));

let mockReady = true;
jest.mock('@/core/db/content/open', () => ({
  openContentDb: () => ({ executor: {} }),
  useContentDb: () => ({ error: null, ready: mockReady }),
}));

jest.mock('@/features/hijri/data/adjustment', () => ({
  useHijriAdjustment: () => [0, jest.fn()],
}));

jest.mock('@/features/reader/data/verses', () => ({
  getVerseRange: (_db: unknown, id: number) => [{ chapterId: 2, id, page: 1, verseNumber: id }],
}));

jest.mock('@/features/reader/data/chapters', () => ({
  ...jest.requireActual('@/features/reader/data/chapters'),
  getChapter: () => ({ nameArabic: 'البقرة', nameSimple: 'Al-Baqarah' }),
}));

jest.mock('../khatma-range', () => ({
  ...jest.requireActual('../khatma-range'),
  rangeLabel: () => 'المصحف كاملًا',
}));

jest.mock('../plan-bounds', () => ({
  resolvePlanBounds: (_db: unknown, start: number) =>
    start === 1 ? { endPage: 604, pagesTotal: 604, startPage: 1 } : { endPage: 604, pagesTotal: 23, startPage: 582 },
}));

jest.mock('../wird-range', () => ({
  resolveWirdRange: () => ({ ayahCount: 148, from: { id: 1 }, to: { id: 148 } }),
}));

jest.mock('../components/KhatmaRangeSheet', () => {
  const { Pressable } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    KhatmaRangeSheet: ({ onDone }: { onDone: (range: { startVerseId: number; endVerseId: number }) => void }) => (
      <Pressable onPress={() => onDone({ endVerseId: 6236, startVerseId: 5673 })} testID="pick-juz-30" />
    ),
  };
});

jest.mock('../components/KhatmaDatePicker', () => {
  const { Pressable } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    KhatmaDatePicker: ({ minimumDate, onPick }: { minimumDate: Date; onPick: (date: Date) => void }) => (
      <Pressable
        onPress={() => onPick(new Date(minimumDate.getFullYear(), minimumDate.getMonth(), minimumDate.getDate() + 10))}
        testID="pick-ten-days-later"
      />
    ),
  };
});

const mockDraft = {
  clockTime: '21:00',
  enabled: true,
  id: 'reminder-1',
  offsetMinutes: null,
  prayer: null,
  triggerType: 'clock' as const,
};
jest.mock('../components/KhatmaRemindersSection', () => {
  const { Pressable } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    KhatmaRemindersSection: ({ onChange }: { onChange: (next: unknown[]) => void }) => (
      <Pressable onPress={() => onChange([mockDraft])} testID="add-reminder" />
    ),
  };
});
jest.mock('../components/LiveKhatmaReminders', () => ({ LiveKhatmaReminders: () => null }));
jest.mock('../reminders/repository', () => ({ saveKhatmaReminders: jest.fn() }));
jest.mock('../reminders/resync', () => ({ resyncKhatmaReminders: jest.fn(() => Promise.resolve()) }));

jest.mock('../ramadan', () => ({
  nextRamadan: () => ({ startDate: '2027-02-08', days: 29 }),
}));

const mockUsePlan = jest.fn((): { data: KhatmaPlan[] } => ({ data: [] }));
const mockUsePlanLogs = jest.fn((): { data: KhatmaLog[] } => ({ data: [] }));

jest.mock('@/features/khatma/data', () => {
  const actual = jest.requireActual<typeof import('@/features/khatma/data')>('@/features/khatma/data');
  return {
    ...actual,
    createPlan: jest.fn(() => ({ id: 'new-plan' })),
    updatePlan: jest.fn(),
    usePlan: () => mockUsePlan(),
    usePlanLogs: () => mockUsePlanLogs(),
  };
});

jest.mock('@/features/notifications/reminder-service', () => ({
  syncDailyReminder: jest.fn(() => Promise.resolve()),
}));

const TODAY = toLocalDateString(new Date());
const RUNNING_START = addDays(TODAY, -11);

const runningPlan: KhatmaPlan = {
  clientUpdatedAt: 1,
  completedAt: null,
  durationDays: 30,
  endVerseId: 6236,
  id: 'plan-1',
  name: null,
  startDate: RUNNING_START,
  startVerseId: 1,
  status: 'active',
  type: 'tilawah',
};

const log: KhatmaLog = {
  clientUpdatedAt: 1,
  date: RUNNING_START,
  id: 'log-1',
  lastVerseId: 20,
  pagesRead: 3,
  planId: 'plan-1',
};

beforeEach(() => {
  mockReady = true;
  mockUsePlan.mockReturnValue({ data: [] });
  mockUsePlanLogs.mockReturnValue({ data: [] });
  jest.mocked(createPlan).mockClear();
  jest.mocked(updatePlan).mockClear();
  jest.mocked(router.replace).mockClear();
  jest.mocked(router.back).mockClear();
  jest.mocked(syncDailyReminder).mockClear();
});

describe('KhatmaFormScreen, new khatma', () => {
  it('creates a khatma with the default type, the whole mushaf, today and 30 days, then opens it', async () => {
    const view = await renderUi(<KhatmaFormScreen />);

    await act(async () => {
      await fireEvent.press(view.getByTestId('screen-khatma-form-submit'));
    });

    expect(createPlan).toHaveBeenCalledWith({
      durationDays: 30,
      endVerseId: 6236,
      name: null,
      startDate: TODAY,
      startVerseId: 1,
      type: 'tilawah',
    });
    expect(syncDailyReminder).toHaveBeenCalled();
    expect(router.replace).toHaveBeenCalledWith('/khatma/new-plan');
  });

  it('sends the trimmed name and the chosen type', async () => {
    const view = await renderUi(<KhatmaFormScreen />);

    await fireEvent.changeText(view.getByLabelText('الاسم'), '  ختمة الصباح  ');
    await fireEvent.press(view.getByRole('radio', { name: 'مراجعة' }));
    await fireEvent.press(view.getByTestId('screen-khatma-form-submit'));

    expect(createPlan).toHaveBeenCalledWith(expect.objectContaining({ name: 'ختمة الصباح', type: 'review' }));
  });

  it('counts the days with the stepper, one at a time', async () => {
    const view = await renderUi(<KhatmaFormScreen />);

    await fireEvent.press(view.getByRole('button', { name: 'أكثر' }));
    await fireEvent.press(view.getByRole('button', { name: 'أكثر' }));
    await fireEvent.press(view.getByTestId('screen-khatma-form-submit'));

    expect(createPlan).toHaveBeenCalledWith(expect.objectContaining({ durationDays: 32 }));
  });

  it('fills the Ramadan dates, with the Ramadan name when the name is empty', async () => {
    const view = await renderUi(<KhatmaFormScreen />);

    await fireEvent.press(view.getByTestId('screen-khatma-form-ramadan'));
    await fireEvent.press(view.getByTestId('screen-khatma-form-submit'));

    expect(createPlan).toHaveBeenCalledWith(
      expect.objectContaining({ durationDays: 29, name: 'ختمة رمضان', startDate: '2027-02-08' }),
    );
  });

  it('saves the reminders on the new khatma and plans them', async () => {
    const view = await renderUi(<KhatmaFormScreen />);

    await fireEvent.press(view.getByTestId('add-reminder'));
    await fireEvent.press(view.getByTestId('screen-khatma-form-submit'));

    expect(saveKhatmaReminders).toHaveBeenCalledWith('new-plan', [mockDraft]);
    expect(resyncKhatmaReminders).toHaveBeenCalled();
  });

  it('keeps the pages a day when the range changes', async () => {
    const view = await renderUi(<KhatmaFormScreen />);

    // 30 days of 604 pages is 21 pages a day; juz 30 is 23 pages, so 2 days.
    await fireEvent.press(view.getByText('صفحات يوميًا'));
    await fireEvent.press(view.getByTestId('screen-khatma-form-range'));
    await fireEvent.press(view.getByTestId('pick-juz-30'));
    await fireEvent.press(view.getByTestId('screen-khatma-form-submit'));

    expect(createPlan).toHaveBeenCalledWith(expect.objectContaining({ durationDays: 2, startVerseId: 5673 }));
  });

  it('keeps the end date when the start date moves', async () => {
    const view = await renderUi(<KhatmaFormScreen />);

    // The default end is day 30. Starting ten days later leaves 20 days.
    await fireEvent.press(view.getByText('تاريخ الختم'));
    await fireEvent.press(view.getByTestId('screen-khatma-form-start-date'));
    await fireEvent.press(view.getByTestId('pick-ten-days-later'));
    await fireEvent.press(view.getByTestId('screen-khatma-form-submit'));

    expect(createPlan).toHaveBeenCalledWith(expect.objectContaining({ durationDays: 20, startDate: addDays(TODAY, 10) }));
  });

  it('shows the save error inline and stays on the form', async () => {
    jest.mocked(createPlan).mockImplementationOnce(() => {
      throw new Error('disk full');
    });
    const view = await renderUi(<KhatmaFormScreen />);

    await fireEvent.press(view.getByTestId('screen-khatma-form-submit'));

    expect(view.getByText('تعذّر حفظ الختمة. حاول مرة أخرى.')).toHaveProp('accessibilityLiveRegion', 'polite');
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('creates one khatma on a double tap', async () => {
    const view = await renderUi(<KhatmaFormScreen />);

    await fireEvent.press(view.getByTestId('screen-khatma-form-submit'));
    await fireEvent.press(view.getByTestId('screen-khatma-form-submit'));

    expect(createPlan).toHaveBeenCalledTimes(1);
  });

  it('disables the primary button until the content database is ready', async () => {
    mockReady = false;
    const view = await renderUi(<KhatmaFormScreen />);

    expect(view.getByTestId('screen-khatma-form-submit').props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('names the screen and the button in English', async () => {
    const view = await renderUi(<KhatmaFormScreen />, { locale: 'en' });

    expect(view.getByRole('header', { name: 'New khatma' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'Start khatma' })).toBeOnTheScreen();
    expect(view.getByRole('radio', { name: 'Reflection' })).toBeOnTheScreen();
  });
});

describe('KhatmaFormScreen, editing', () => {
  it('shows the header only when the khatma is missing or finished', async () => {
    mockUsePlan.mockReturnValue({ data: [{ ...runningPlan, status: 'completed' }] });
    const view = await renderUi(<KhatmaFormScreen planId="plan-1" />);

    expect(view.getByRole('header', { name: 'تعديل الختمة' })).toBeOnTheScreen();
    expect(view.queryByTestId('screen-khatma-form-submit')).toBeNull();
  });

  it('saves nothing when no field changed, so an overdue khatma keeps its duration', async () => {
    mockUsePlan.mockReturnValue({ data: [{ ...runningPlan, startDate: addDays(TODAY, -40) }] });
    const view = await renderUi(<KhatmaFormScreen planId="plan-1" />);

    await fireEvent.press(view.getByTestId('screen-khatma-form-submit'));

    expect(updatePlan).not.toHaveBeenCalled();
    expect(router.back).toHaveBeenCalled();
  });

  it('patches only the name when only the name changed', async () => {
    mockUsePlan.mockReturnValue({ data: [runningPlan] });
    const view = await renderUi(<KhatmaFormScreen planId="plan-1" />);

    await fireEvent.changeText(view.getByLabelText('الاسم'), 'جديد');
    await fireEvent.press(view.getByTestId('screen-khatma-form-submit'));

    expect(updatePlan).toHaveBeenCalledWith('plan-1', { name: 'جديد' });
    expect(createPlan).not.toHaveBeenCalled();
  });

  it('stores a changed pace as the days elapsed plus the days shown', async () => {
    mockUsePlan.mockReturnValue({ data: [runningPlan] });
    const view = await renderUi(<KhatmaFormScreen planId="plan-1" />);

    // Day 12 shows 19 days left; one more makes 20, stored as 11 + 20.
    await fireEvent.press(view.getByRole('button', { name: 'أكثر' }));
    await fireEvent.press(view.getByTestId('screen-khatma-form-submit'));

    expect(updatePlan).toHaveBeenCalledWith('plan-1', { durationDays: 31 });
  });

  it('locks the range and start date after the first log, and hides the Ramadan button', async () => {
    mockUsePlan.mockReturnValue({ data: [runningPlan] });
    mockUsePlanLogs.mockReturnValue({ data: [log] });
    const view = await renderUi(<KhatmaFormScreen planId="plan-1" />);

    expect(view.getByTestId('screen-khatma-form-range').props.accessibilityState).toMatchObject({ disabled: true });
    expect(view.getByTestId('screen-khatma-form-start-date').props.accessibilityState).toMatchObject({ disabled: true });
    expect(view.getByText('لا يتغيّر النطاق وتاريخ البدء بعد بدء القراءة.')).toBeOnTheScreen();
    expect(view.queryByTestId('screen-khatma-form-ramadan')).toBeNull();
  });

  it('does not lock an untouched khatma with no logs', async () => {
    mockUsePlan.mockReturnValue({ data: [runningPlan] });
    const view = await renderUi(<KhatmaFormScreen planId="plan-1" />);

    expect(view.getByTestId('screen-khatma-form-range').props.accessibilityState).toMatchObject({ disabled: false });
    expect(view.queryByText('لا يتغيّر النطاق وتاريخ البدء بعد بدء القراءة.')).toBeNull();
  });

  it('shows the save label in English', async () => {
    mockUsePlan.mockReturnValue({ data: [runningPlan] });
    const view = await renderUi(<KhatmaFormScreen planId="plan-1" />, { locale: 'en' });

    expect(view.getByRole('button', { name: 'Save' })).toBeOnTheScreen();
  });
});
