import { useTranslation } from 'react-i18next';

import { ExactAlarmDialog } from '@/features/salah/components/ExactAlarmDialog';
import { PrayerPermissionDialog } from '@/features/salah/components/PrayerPermissionDialog';
import { bellNameKey, type BellName } from '@/features/salah/data/bells';
import { useBell } from '@/features/salah/hooks';
import { ToggleRow } from '@/shared/ui/ToggleRow';

/**
 * One bell's switch in Settings: a prayer, or a seasonal reminder (ADR 0144). It is the same bell the الصلاة row shows:
 * both read and write the MMKV key through `useBell`, so the two stay in step. Turning it on asks for permission; a
 * refusal reverts the switch and shows the shared permission dialog.
 */
export function PrayerReminderRow({
  prayer,
  separator,
  subtitle,
}: {
  prayer: BellName;
  separator?: 'line' | 'strong';
  /** A caption under the title, for the seasonal rows. */
  subtitle?: string;
}) {
  const { t } = useTranslation();
  const { enabled, setEnabled, permissionDenied, dismissPermissionDenied, exactAlarmNeeded, dismissExactAlarm, grantExactAlarm } =
    useBell(prayer);

  return (
    <>
      <ToggleRow
        onValueChange={(on) => {
          void setEnabled(on);
        }}
        separator={separator}
        subtitle={subtitle}
        testID={`prayer-reminder-${prayer}`}
        title={t('salah.notify', { name: t(bellNameKey(prayer)) })}
        value={enabled}
      />
      <PrayerPermissionDialog onClose={dismissPermissionDenied} visible={permissionDenied} />
      <ExactAlarmDialog onClose={dismissExactAlarm} onConfirm={() => void grantExactAlarm()} visible={exactAlarmNeeded} />
    </>
  );
}
