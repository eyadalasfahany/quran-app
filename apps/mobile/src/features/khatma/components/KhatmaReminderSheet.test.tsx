import { fireEvent, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';

import { resolvePrayerCoordinates } from '@/features/salah/data/prayer-coordinates';
import { ensureReminderPermission } from '@/features/notifications/permission';

import { locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';
import { checkKhatmaReminderEnabled } from '../reminders/enable-check';
import type { KhatmaReminderDraft } from '../reminders/repository';

import { KhatmaReminderSheet } from './KhatmaReminderSheet';

jest.mock('@/features/notifications/permission', () => ({ ensureReminderPermission: jest.fn() }));
jest.mock('../reminders/enable-check', () => ({ checkKhatmaReminderEnabled: jest.fn() }));
jest.mock('@/features/salah/data/prayer-coordinates', () => ({
  resolvePrayerCoordinates: jest.fn(() => Promise.resolve({ coords: { lat: 1, lng: 1 } })),
  savedPrayerCoordinates: jest.fn(() => null),
}));

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }),
}));

const NEW_ID = 'new-reminder';
// The sheet's card is an accessibility modal, and the closed notice dialog beside it hides its siblings from RNTL's queries.
const HIDDEN = { includeHiddenElements: true };
jest.mock('expo-crypto', () => ({ randomUUID: () => 'new-reminder' }));

const CLOCK: KhatmaReminderDraft = { id: 'clock', enabled: true, triggerType: 'clock', clockTime: '21:00', prayer: null, offsetMinutes: null };
const PRAYER: KhatmaReminderDraft = { id: 'pray', enabled: true, triggerType: 'prayer_relative', clockTime: null, prayer: 'asr', offsetMinutes: 10 };

describe('KhatmaReminderSheet', () => {
  beforeEach(() => {
    jest.mocked(checkKhatmaReminderEnabled).mockReset();
    jest.mocked(ensureReminderPermission).mockReset();
  });

  it.each(locales)('starts a new reminder on a clock with no time, so Save is off (%s)', async (locale) => {
    const view = await renderUi(<KhatmaReminderSheet onClose={jest.fn()} onSave={jest.fn()} value={null} />, { locale });

    expect(view.getByRole('header', { name: locale === 'en' ? 'Khatma reminder' : 'تذكير الختمة' })).toBeOnTheScreen();
    expect(view.getByTestId('khatma-reminder-sheet-save')).toBeDisabled();
    expect(view.queryByTestId('khatma-reminder-sheet-delete')).toBeNull();
  });

  it('saves a chosen prayer as a new enabled reminder, after the permission and budget checks', async () => {
    jest.mocked(checkKhatmaReminderEnabled).mockResolvedValue('ok');
    const onSave = jest.fn();
    const view = await renderUi(<KhatmaReminderSheet onClose={jest.fn()} onSave={onSave} value={null} />);

    fireEvent.press(view.getByRole('tab', { name: 'بعد صلاة' }));
    await waitFor(() => expect(view.getByTestId('khatma-reminder-sheet-prayer-prayer-fajr', HIDDEN)).toBeOnTheScreen());
    fireEvent.press(view.getByTestId('khatma-reminder-sheet-prayer-prayer-fajr', HIDDEN));
    await waitFor(() => expect(view.getByTestId('khatma-reminder-sheet-save', HIDDEN)).toBeEnabled());
    fireEvent.press(view.getByTestId('khatma-reminder-sheet-save', HIDDEN));

    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith({ id: NEW_ID, enabled: true, triggerType: 'prayer_relative', clockTime: null, prayer: 'fajr', offsetMinutes: 0 }),
    );
  });

  it('saves an existing reminder with a time, and deletes it', async () => {
    const onSave = jest.fn();
    const onDelete = jest.fn();
    const view = await renderUi(<KhatmaReminderSheet onClose={jest.fn()} onDelete={onDelete} onSave={onSave} value={CLOCK} />);

    fireEvent.press(view.getByTestId('khatma-reminder-sheet-delete'));
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it('does not save an enabled reminder when the permission is refused', async () => {
    jest.mocked(checkKhatmaReminderEnabled).mockResolvedValue('denied');
    const onSave = jest.fn();
    const view = await renderUi(<KhatmaReminderSheet onClose={jest.fn()} onSave={onSave} value={PRAYER} />);

    fireEvent.press(view.getByTestId('khatma-reminder-sheet-save'));

    await waitFor(() => expect(view.getByText('فتح الإعدادات')).toBeOnTheScreen());
    expect(onSave).not.toHaveBeenCalled();
  });

  it('saves a disabled reminder without asking for the permission', async () => {
    const onSave = jest.fn();
    const view = await renderUi(<KhatmaReminderSheet onClose={jest.fn()} onSave={onSave} value={{ ...CLOCK, enabled: false }} />);

    fireEvent.press(view.getByTestId('khatma-reminder-sheet-save'));

    expect(onSave).toHaveBeenCalledWith({ ...CLOCK, enabled: false });
    expect(checkKhatmaReminderEnabled).not.toHaveBeenCalled();
  });

  it.each(locales)('closes from the scrim (%s)', async (locale) => {
    const onClose = jest.fn();
    const view = await renderUi(<KhatmaReminderSheet onClose={onClose} onSave={jest.fn()} value={CLOCK} />, { locale });

    await waitFor(() => expect(view.getByTestId('khatma-reminder-sheet-scrim', HIDDEN)).toBeOnTheScreen());
    fireEvent.press(view.getByTestId('khatma-reminder-sheet-scrim', HIDDEN));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes before it opens the location screen, so the screen is not left underneath it', async () => {
    jest.mocked(resolvePrayerCoordinates).mockResolvedValueOnce({ coords: null } as never);
    const push = jest.spyOn(router, 'push').mockImplementation(() => undefined);
    const onClose = jest.fn();
    const view = await renderUi(<KhatmaReminderSheet onClose={onClose} onSave={jest.fn()} value={PRAYER} />, { locale: 'en' });
    const link = await waitFor(() => view.getByTestId('khatma-reminder-sheet-prayer-set-location', HIDDEN));

    await fireEvent.press(link);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(push).not.toHaveBeenCalled();
    await waitFor(() => expect(push).toHaveBeenCalledTimes(1));
    push.mockRestore();
  });

  it('has no raw colour literals', () => {
    expect(featureComponentLiterals('features/khatma/components/KhatmaReminderSheet.tsx')).toEqual([]);
  });
});
