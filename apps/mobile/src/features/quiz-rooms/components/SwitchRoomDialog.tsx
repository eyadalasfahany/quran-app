import { useTranslation } from 'react-i18next';

import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';

/** Asked when the phone already has a place in another room: nobody is in two rooms at once. */
export function SwitchRoomDialog({ visible, onCancel, onConfirm, onHidden, testID = 'switch-room' }: { visible: boolean; onCancel: () => void; onConfirm: () => void; onHidden?: () => void; testID?: string }) {
  const { t } = useTranslation();
  return (
    <ConfirmDialog
      cancelLabel={t('quizRooms.confirm.stay')}
      confirmLabel={t('quizRooms.confirm.switchConfirm')}
      message={t('quizRooms.confirm.switchMessage')}
      onCancel={onCancel}
      onConfirm={onConfirm}
      onHidden={onHidden}
      testID={testID}
      title={t('quizRooms.confirm.switchTitle')}
      visible={visible}
    />
  );
}
