import { useTranslation } from 'react-i18next';

import { ConfirmDialog } from '@/shared/ui';

import { ExactAlarmSteps } from './ExactAlarmSteps';

const EXACT_ALARM_ICON = { ios: 'bell.badge', android: 'alarm' } as const;

/**
 * Asks for exact-alarm access on Android 14+, so a prayer notification arrives on its minute instead of late. It is
 * shown after a bell turns on and the system has denied exact alarms. The bell stays on either way; the dialog only
 * offers the Settings screen, with three numbered steps on how to turn alarms on there. Shared ConfirmDialog, so it
 * follows the app theme and reading direction (ADR 0034). `onHidden` runs once the dialog has closed, for a caller that
 * opens another screen after it.
 */
export function ExactAlarmDialog({
  visible,
  onClose,
  onConfirm,
  onHidden,
  testID = 'exact-alarm-dialog',
}: {
  visible: boolean;
  onClose: () => void;
  onConfirm: () => void;
  onHidden?: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();

  return (
    <ConfirmDialog
      cancelLabel={t('common.cancel')}
      confirmLabel={t('common.openSettings')}
      icon={EXACT_ALARM_ICON}
      onCancel={onClose}
      onConfirm={onConfirm}
      onHidden={onHidden}
      testID={testID}
      title={t('salah.exactAlarm.title')}
      visible={visible}
    >
      <ExactAlarmSteps />
    </ConfirmDialog>
  );
}
