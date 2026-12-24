import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { formatNumber, useLocale } from '@/core/i18n';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';

import { getRoomSession } from '../data/instance';
import type { Room } from '../data/types';
import { nameOf } from '../data/view-models';
import { quizRoomHref } from '../routes';
import { ReturnToRoomCard } from './ReturnToRoomCard';
import type { RoomIconName } from './types';

/**
 * «مكانك محفوظ» on the quiz home (frame QuizHomeRoomsReturn): the room this phone still has a place in, what it is doing now,
 * and the way back to it. Leaving asks first.
 */
export function ReturnToRoomSection({ room, onLeft, testID = 'return-to-room' }: { room: Room; onLeft: () => void; testID?: string }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const [asking, setAsking] = useState(false);
  const confirmed = useRef(false);
  const iconName = (icon: RoomIconName) => t(`quizRooms.icon.${icon}`);
  const host = room.members.find((member) => member.seat === room.hostSeat);
  const status =
    room.status === 'lobby'
      ? t('quizRooms.return.lobby')
      : room.status === 'finished' || room.game === null
        ? t('quizRooms.return.finished')
        : t('quizRooms.return.playing', { number: formatNumber(room.game.questionIndex + 1, locale), total: formatNumber(room.game.questionCount, locale) });

  return (
    <>
      <ReturnToRoomCard
        icon={host?.icon ?? 'crescent'}
        onLeave={() => setAsking(true)}
        onReturn={() => {
          void getRoomSession().restore();
          router.push(quizRoomHref.room);
        }}
        roomTitle={t('quizRooms.room.title', { name: host === undefined ? '' : nameOf(host, iconName) })}
        statusLine={status}
        testID={testID}
      />
      <ConfirmDialog
        cancelLabel={t('quizRooms.confirm.stay')}
        confirmLabel={t('quizRooms.confirm.leaveConfirm')}
        destructive
        message={t('quizRooms.confirm.leaveMessage')}
        onCancel={() => setAsking(false)}
        onConfirm={() => {
          confirmed.current = true;
          setAsking(false);
        }}
        // The card goes only once the dialog has: an unmounted dialog that still shows blocks every touch on iOS.
        onHidden={() => {
          if (confirmed.current) {
            confirmed.current = false;
            void getRoomSession().leave();
            onLeft();
          }
        }}
        testID={`${testID}-confirm`}
        title={t('quizRooms.confirm.leaveTitle')}
        visible={asking}
      />
    </>
  );
}
