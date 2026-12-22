import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { formatTime, useLocale } from '@/core/i18n';
import { ensureReminderPermission } from '@/features/notifications/permission';
import { ReminderPermissionDialog } from '@/features/reminders/components/ReminderPermissionDialog';
import { ToggleRow } from '@/shared/ui/ToggleRow';

import { isEveningReminderOn, resyncEveningReminder, setEveningReminderOn } from '../reminder';
import { useStreaks } from '../state/rewards-store';

/** The reminder's fixed time, 21:00, as the reader's locale writes a clock. */
const REMINDER_CLOCK = new Date(2000, 0, 1, 21, 0, 0, 0);

/**
 * The «ذكّرني إن لم أقرأ» switch (off by default). Turning it on asks for the notification permission in context; a denied
 * answer leaves it off and shows the permission pop-up, as the zakat reminder does. Every change re-plans the reminder.
 */
export function EveningReminderRow() {
  const { t } = useTranslation();
  const locale = useLocale();
  const view = useStreaks();
  const [enabled, setEnabled] = useState(isEveningReminderOn);
  const [denied, setDenied] = useState(false);

  const apply = (on: boolean) => {
    setEnabled(on);
    setEveningReminderOn(on);
    void resyncEveningReminder(view);
  };

  const handleToggle = (on: boolean) => {
    if (!on) {
      apply(false);
      return;
    }
    void ensureReminderPermission().then((granted) => {
      if (granted) {
        apply(true);
        return;
      }
      setDenied(true);
    });
  };

  return (
    <>
      <ToggleRow
        onValueChange={handleToggle}
        subtitle={t('rewards.reminder.time', { time: formatTime(REMINDER_CLOCK, locale) })}
        testID="rewards-evening-reminder"
        title={t('rewards.reminder.title')}
        value={enabled}
      />
      <ReminderPermissionDialog onClose={() => setDenied(false)} visible={denied} />
    </>
  );
}
