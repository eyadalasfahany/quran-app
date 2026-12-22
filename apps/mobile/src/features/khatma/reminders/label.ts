import type { TFunction } from 'i18next';

import { formatNumber, formatTime, type Locale } from '@/core/i18n';
import { clockTrigger } from '@/features/azkar/reminders/schedule';

import type { KhatmaReminderDraft } from './repository';

/** One reminder's short time: «٩:٠٠ م» for a clock time, «بعد الفجر» after a prayer. Null while it has no time yet. */
export function reminderLabel(reminder: KhatmaReminderDraft, t: TFunction, locale: Locale): string | null {
  if (reminder.triggerType === 'clock') {
    const trigger = clockTrigger(reminder.clockTime);
    if (trigger === null) {
      return null;
    }
    const date = new Date();
    date.setHours(trigger.hour, trigger.minute, 0, 0);
    return formatTime(date, locale);
  }
  if (reminder.prayer === null) {
    return null;
  }
  return t('khatma.reminders.after', { prayer: t(`home.salah.${reminder.prayer}`) });
}

/** The label of the first enabled reminder that has a time, for a khatma's list card. Null when there is none. */
export function khatmaReminderLabel(reminders: readonly KhatmaReminderDraft[], t: TFunction, locale: Locale): string | null {
  for (const reminder of reminders) {
    const label = reminder.enabled ? reminderLabel(reminder, t, locale) : null;
    if (label !== null) {
      return label;
    }
  }
  return null;
}

/** «بعد ١٠ دقائق من الأذان», «عند أذان الفجر» at zero, or null for a clock reminder. */
export function prayerDetail(reminder: KhatmaReminderDraft, t: TFunction, locale: Locale): string | null {
  if (reminder.prayer === null || reminder.offsetMinutes === null) {
    return null;
  }
  if (reminder.offsetMinutes === 0) {
    return t('khatma.reminders.at', { prayer: t(`home.salah.${reminder.prayer}`) });
  }
  return t('khatma.reminders.afterDetail', {
    count: reminder.offsetMinutes,
    formatted: formatNumber(reminder.offsetMinutes, locale),
  });
}
