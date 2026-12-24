import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useExactAlarmNotice } from '../hooks/useExactAlarmNotice';

import { ExactAlarmDialog } from './ExactAlarmDialog';
import { SalahLinkRow } from './SalahLinkRow';

const ALARM_ICON = { ios: 'alarm', android: 'alarm' } as const;

/**
 * The الصلاة screen's offer of exact-alarm access (ADR 0082). Shown only while a prayer bell is on and the system denies
 * exact alarms, so late prayer alerts have a one-tap fix. Tapping it opens ExactAlarmDialog. Confirming closes the dialog
 * and then opens the system screen, so the grant never starts while the dialog is still closing. Cancel only closes.
 * Renders nothing while hidden, so it leaves no gap in the list.
 */
export function ExactAlarmNotice() {
  const { t } = useTranslation();
  const { visible, grant } = useExactAlarmNotice();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [grantPending, setGrantPending] = useState(false);

  return (
    <>
      {visible ? (
        <SalahLinkRow
          icon={ALARM_ICON}
          onPress={() => setDialogOpen(true)}
          subtitle={t('salah.exactAlarm.noticeBody')}
          testID="salah-exact-alarm"
          title={t('salah.exactAlarm.noticeTitle')}
        />
      ) : null}
      <ExactAlarmDialog
        onClose={() => setDialogOpen(false)}
        onConfirm={() => {
          setDialogOpen(false);
          setGrantPending(true);
        }}
        onHidden={() => {
          if (grantPending) {
            setGrantPending(false);
            void grant();
          }
        }}
        visible={dialogOpen}
      />
    </>
  );
}
