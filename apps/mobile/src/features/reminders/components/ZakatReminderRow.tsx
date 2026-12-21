import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { storage, storageKeys } from '@/core/storage/mmkv';
import { ensureReminderPermission } from '@/features/notifications/permission';
import { readZakatDate } from '@/features/zakat/data/zakat-date-repository';
import { syncZakatReminder } from '@/features/zakat/reminders/zakat-reminder-service';
import { ToggleRow } from '@/shared/ui/ToggleRow';

import { ReminderPermissionDialog } from './ReminderPermissionDialog';

/** The zakat-year reminder on the reminders hub. Off and disabled until a date is saved on the calculator. */
export function ZakatReminderRow() {
  const { t } = useTranslation();
  const [hasDate, setHasDate] = useState(false);
  const [enabled, setEnabled] = useState(() => storage.getBoolean(storageKeys.zakat.reminder) === true);
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    void readZakatDate().then((saved) => {
      setHasDate(saved !== null);
    });
  }, []);

  const apply = (on: boolean) => {
    setEnabled(on);
    storage.set(storageKeys.zakat.reminder, on);
    void syncZakatReminder();
  };

  const handleToggle = (on: boolean) => {
    if (!hasDate) {
      return;
    }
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
        subtitle={hasDate ? t('zakat.reminder.note') : t('zakat.reminder.needsDate')}
        testID="zakat-reminder-hub"
        title={t('zakat.reminder.hubTitle')}
        value={hasDate && enabled}
      />
      <ReminderPermissionDialog onClose={() => setDenied(false)} visible={denied} />
    </>
  );
}
