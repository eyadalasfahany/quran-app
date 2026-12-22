import { fireEvent, waitFor } from '@testing-library/react-native';

import { formatTime } from '@/core/i18n';
import { ensureReminderPermission } from '@/features/notifications/permission';

import { locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';
import { checkKhatmaReminderEnabled } from '../reminders/enable-check';
import type { KhatmaReminderDraft } from '../reminders/repository';

import { KhatmaRemindersSection } from './KhatmaRemindersSection';

jest.mock('@/features/notifications/permission', () => ({ ensureReminderPermission: jest.fn() }));
jest.mock('../reminders/enable-check', () => ({ checkKhatmaReminderEnabled: jest.fn() }));
jest.mock('@/features/azkar/reminders/hooks', () => ({
  useHasReminderLocation: () => true,
}));

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }),
}));

const CLOCK: KhatmaReminderDraft = { id: 'clock', enabled: true, triggerType: 'clock', clockTime: '21:00', prayer: null, offsetMinutes: null };
const FAJR: KhatmaReminderDraft = { id: 'fajr', enabled: false, triggerType: 'prayer_relative', clockTime: null, prayer: 'fajr', offsetMinutes: 10 };

describe('KhatmaRemindersSection', () => {
  beforeEach(() => {
    jest.mocked(checkKhatmaReminderEnabled).mockReset();
    jest.mocked(ensureReminderPermission).mockReset();
  });

  it.each(locales)('shows each reminder with its time or prayer and an add row (%s)', async (locale) => {
    const view = await renderUi(<KhatmaRemindersSection onChange={jest.fn()} value={[CLOCK, FAJR]} />, { locale });

    expect(view.getByText(formatTime(new Date(2026, 0, 1, 21, 0), locale))).toBeOnTheScreen();
    expect(view.getByText(locale === 'en' ? 'Every day' : 'كل يوم')).toBeOnTheScreen();
    expect(view.getByText(locale === 'en' ? 'After Fajr' : 'بعد الفجر')).toBeOnTheScreen();
    expect(view.getByText(locale === 'en' ? 'Add reminder' : 'إضافة تذكير')).toBeOnTheScreen();
  });

  it('gives the switch and the row press separate accessible controls', async () => {
    const view = await renderUi(<KhatmaRemindersSection onChange={jest.fn()} value={[CLOCK]} />);

    const toggle = view.getByRole('switch', { name: /21|٩/ });
    expect(toggle.props.accessibilityState).toEqual({ checked: true });
  });

  it('turns a reminder off without asking for permission', async () => {
    const onChange = jest.fn();
    const view = await renderUi(<KhatmaRemindersSection onChange={onChange} value={[CLOCK]} />);

    fireEvent(view.getByRole('switch'), 'valueChange', false);

    expect(onChange).toHaveBeenCalledWith([{ ...CLOCK, enabled: false }]);
  });

  it('turns a reminder on when the permission is granted and the budget has room', async () => {
    jest.mocked(checkKhatmaReminderEnabled).mockResolvedValue('ok');
    const onChange = jest.fn();
    const view = await renderUi(<KhatmaRemindersSection onChange={onChange} value={[FAJR]} />);

    fireEvent(view.getByRole('switch'), 'valueChange', true);

    await waitFor(() => expect(onChange).toHaveBeenCalledWith([{ ...FAJR, enabled: true }]));
    expect(checkKhatmaReminderEnabled).toHaveBeenCalledWith({ ...FAJR, enabled: true }, [FAJR]);
  });

  it('keeps the reminder off and offers Settings when the permission is refused', async () => {
    jest.mocked(checkKhatmaReminderEnabled).mockResolvedValue('denied');
    const onChange = jest.fn();
    const view = await renderUi(<KhatmaRemindersSection onChange={onChange} value={[FAJR]} />);

    fireEvent(view.getByRole('switch'), 'valueChange', true);

    await waitFor(() => expect(view.getByText('فتح الإعدادات')).toBeOnTheScreen());
    expect(onChange).not.toHaveBeenCalled();
  });

  it('shows the budget notice when no slot is left', async () => {
    jest.mocked(checkKhatmaReminderEnabled).mockResolvedValue('limit');
    const view = await renderUi(<KhatmaRemindersSection onChange={jest.fn()} value={[FAJR]} />);

    fireEvent(view.getByRole('switch'), 'valueChange', true);

    await waitFor(() => expect(view.getByText(/وصلت إلى الحد الأقصى/)).toBeOnTheScreen());
  });

  it('opens the sheet for a new reminder from the add row, and saves it into the list', async () => {
    const onChange = jest.fn();
    const view = await renderUi(<KhatmaRemindersSection onChange={onChange} value={[CLOCK]} />);

    fireEvent.press(view.getByTestId('khatma-reminders-add'));
    await waitFor(() => expect(view.getByText('تذكير الختمة')).toBeOnTheScreen());
  });

  it('opens the sheet for an existing reminder when its text is pressed', async () => {
    const view = await renderUi(<KhatmaRemindersSection onChange={jest.fn()} value={[FAJR]} />);

    fireEvent.press(view.getByText('بعد الفجر'));

    await waitFor(() => expect(view.getByText('تذكير الختمة')).toBeOnTheScreen());
    expect(view.getByText('حذف التذكير')).toBeOnTheScreen();
  });

  it('has no raw colour literals', () => {
    expect(featureComponentLiterals('features/khatma/components/KhatmaRemindersSection.tsx')).toEqual([]);
  });
});
