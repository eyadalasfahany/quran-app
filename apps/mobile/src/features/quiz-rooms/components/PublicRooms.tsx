import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { V2GroupTitle } from '@/shared/ui/V2GroupTitle';
import { V2ListGroup } from '@/shared/ui/V2ListGroup';

import type { PublicRoomsState } from '../data/hooks/usePublicRooms';
import { quizRoomHref, quizRoomJoinHref } from '../routes';
import { PublicRoomRow } from './PublicRoomRow';
import { PublicRoomsEmpty } from './PublicRoomsEmpty';
import { RoomErrorText } from './RoomErrorText';

/** «غرف عامة الآن» (frames QuizRoomFind, QuizRoomsHub): the public rooms that can be joined now, or that there are none. A room opens the join screen. */
export function PublicRooms({ list, testID = 'public-rooms' }: { list: PublicRoomsState; testID?: string }) {
  const { t } = useTranslation();
  return (
    <>
      <V2GroupTitle testID={`${testID}-list-title`} title={t('quizRooms.find.listTitle')} tone="gold" />
      {list.status === 'error' ? <RoomErrorText testID={`${testID}-list-error`} text={t('quizRooms.find.listFailed')} /> : null}
      {list.rooms.length > 0 ? (
        <V2ListGroup testID={`${testID}-list`}>
          {list.rooms.map((room) => (
            <PublicRoomRow
              key={room.id}
              onPress={() => router.push(quizRoomJoinHref({ roomId: room.id }))}
              room={{
                id: room.id,
                icon: room.host.icon,
                title: t('quizRooms.room.title', { name: t(`quizRooms.icon.${room.host.icon}`) }),
                memberCount: room.memberCount,
                memberLimit: room.memberLimit,
                options: room.options,
              }}
              testID={`${testID}-row-${room.id}`}
            />
          ))}
        </V2ListGroup>
      ) : list.status === 'ready' ? (
        <PublicRoomsEmpty onCreate={() => router.push(quizRoomHref.create)} testID={`${testID}-empty`} />
      ) : null}
    </>
  );
}
