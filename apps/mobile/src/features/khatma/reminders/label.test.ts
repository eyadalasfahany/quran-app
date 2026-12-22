import { formatNumber, i18n } from '@/core/i18n';

import { khatmaReminderLabel, prayerDetail, reminderLabel } from './label';
import type { KhatmaReminderDraft } from './repository';

const CLOCK: KhatmaReminderDraft = { id: 'c', enabled: true, triggerType: 'clock', clockTime: '21:00', prayer: null, offsetMinutes: null };
const FAJR: KhatmaReminderDraft = { id: 'f', enabled: true, triggerType: 'prayer_relative', clockTime: null, prayer: 'fajr', offsetMinutes: 10 };

describe('khatma reminder labels', () => {
  it.each(['ar', 'en'] as const)('labels a clock time and a prayer in %s', async (locale) => {
    await i18n.changeLanguage(locale);
    const t = i18n.t.bind(i18n);

    expect(reminderLabel(CLOCK, t, locale)).toMatch(/9:00|٩:٠٠/);
    expect(reminderLabel(FAJR, t, locale)).toBe(t('khatma.reminders.after', { prayer: t('home.salah.fajr') }));
  });

  it('has no label for a clock reminder without a time, or a prayer without one', async () => {
    await i18n.changeLanguage('ar');
    const t = i18n.t.bind(i18n);

    expect(reminderLabel({ ...CLOCK, clockTime: null }, t, 'ar')).toBeNull();
    expect(reminderLabel({ ...FAJR, prayer: null }, t, 'ar')).toBeNull();
  });

  it('takes the first enabled reminder that has a time for the card', async () => {
    await i18n.changeLanguage('ar');
    const t = i18n.t.bind(i18n);

    expect(khatmaReminderLabel([{ ...CLOCK, enabled: false }, FAJR, CLOCK], t, 'ar')).toBe(reminderLabel(FAJR, t, 'ar'));
    expect(khatmaReminderLabel([{ ...CLOCK, enabled: false }], t, 'ar')).toBeNull();
    expect(khatmaReminderLabel([], t, 'ar')).toBeNull();
  });

  it.each(['ar', 'en'] as const)('gives the prayer detail, at the adhan for zero, in %s', async (locale) => {
    await i18n.changeLanguage(locale);
    const t = i18n.t.bind(i18n);

    expect(prayerDetail({ ...FAJR, offsetMinutes: 0 }, t, locale)).toBe(t('khatma.reminders.at', { prayer: t('home.salah.fajr') }));
    expect(prayerDetail(FAJR, t, locale)).toBe(t('khatma.reminders.afterDetail', { count: 10, formatted: formatNumber(10, locale) }));
    expect(prayerDetail(CLOCK, t, locale)).toBeNull();
  });
});
