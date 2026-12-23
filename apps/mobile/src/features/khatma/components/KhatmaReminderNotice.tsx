import { useTranslation } from 'react-i18next';
import { Linking } from 'react-native';

import { ConfirmDialog } from '@/shared/ui';

/** Which notice is open: notifications are refused (`denied`), or the khatma budget is full (`limit`). */
export type KhatmaReminderNoticeState = { kind: 'denied' | 'limit'; open: boolean };

const PERMISSION_DENIED_ICON = { ios: 'bell.slash', android: 'notifications_off' } as const;

/**
 * The shared notice for a khatma reminder that cannot be switched on: a refused permission offers the Settings app, a full
 * budget (`khatma.reminders.limit`) says so. Both are ConfirmDialogs; the parent closes them by setting `open` to false.
 */
export function KhatmaReminderNotice({
  notice,
  onClose,
  testID = 'khatma-reminder-notice',
}: {
  notice: KhatmaReminderNoticeState;
  onClose: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();

  if (notice.kind === 'denied') {
    return (
      <ConfirmDialog
        cancelLabel={t('common.cancel')}
        confirmLabel={t('common.openSettings')}
        icon={PERMISSION_DENIED_ICON}
        message={t('settings.reminders.permissionDeniedBody')}
        onCancel={onClose}
        onConfirm={() => {
          onClose();
          void Linking.openSettings();
        }}
        testID={`${testID}-denied`}
        title={t('settings.reminders.permissionDeniedTitle')}
        visible={notice.open}
      />
    );
  }

  return (
    <ConfirmDialog
      confirmLabel={t('common.done')}
      onCancel={onClose}
      onConfirm={onClose}
      testID={`${testID}-limit`}
      title={t('khatma.reminders.limit')}
      visible={notice.open}
    />
  );
}
