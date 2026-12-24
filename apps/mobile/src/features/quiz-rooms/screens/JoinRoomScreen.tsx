import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { formatNumber, useLocale } from '@/core/i18n';
import { goBackOr } from '@/core/navigation/go-back';

import { CodeField } from '../components/CodeField';
import { JoinForm } from '../components/JoinForm';
import { RoomActionButton } from '../components/RoomActionButton';
import { RoomErrorText } from '../components/RoomErrorText';
import { RoomGoneNotice } from '../components/RoomGoneNotice';
import { RoomPage } from '../components/RoomPage';
import { RoomPlaceholder } from '../components/RoomPlaceholder';
import { RoomTopBar } from '../components/RoomTopBar';
import { SwitchRoomDialog } from '../components/SwitchRoomDialog';
import { ROOM_ICON_NAMES, type RoomIconName } from '../components/types';
import { memberDisplayName } from '../copy/member-name';
import type { RoomKey } from '../data/api';
import { previewEntry, takePreview } from '../data/entry';
import { goneReasonOf, inlineFailureKey } from '../data/failure-copy';
import { getRoomSession } from '../data/instance';
import { mmkvKeyValue, readPlace, rememberedIdentity } from '../data/local-store';
import { failureOf } from '../data/room-error';
import type { RoomPreview } from '../data/types';
import { quizRoomChallengeHref, quizRoomHref } from '../routes';
import { useRoomEntry } from './useRoomEntry';

type JoinParams = { code?: string; roomId?: string; key?: string };

function keyOf({ code, roomId, key }: JoinParams): RoomKey {
  if (typeof key === 'string' && key.length > 0) {
    return { inviteKey: key };
  }
  return typeof roomId === 'string' && roomId.length > 0 ? { roomId } : { code: code ?? '' };
}

/** The remembered icon when it is free, or the first free one. */
export function freeIcon(wanted: RoomIconName | null, taken: readonly RoomIconName[]): RoomIconName {
  if (wanted !== null && !taken.includes(wanted)) {
    return wanted;
  }
  return ROOM_ICON_NAMES.find((icon) => !taken.includes(icon)) ?? 'crescent';
}

/**
 * Joining a room (frames QuizRoomJoin and QuizRoomJoinPublic): which room it is, the icon, the optional name in a private room,
 * and «ادخل». An invite link (`?key=`) skips all that and goes straight in with the remembered icon and name, or a free icon
 * (developer, 24 Dec 2026). A challenge's code or link opens the challenge. A room that is full, playing or gone says so.
 */
export function JoinRoomScreen() {
  const { t } = useTranslation();
  const locale = useLocale();
  const params = useLocalSearchParams<JoinParams>();
  const [key] = useState(() => keyOf(params));
  const byLink = 'inviteKey' in key;
  const session = getRoomSession();
  const back = () => goBackOr(quizRoomHref.find);
  const entry = useRoomEntry({ params: byLink ? { joined: '1' } : undefined, onStay: byLink ? back : undefined });
  const { enter, setFailure } = entry;
  const [room, setRoom] = useState<RoomPreview | null>(null);
  const [identity, setIdentity] = useState<{ icon: RoomIconName; name: string }>({ icon: 'crescent', name: '' });
  const started = useRef(false);

  const open = useCallback(async () => {
    setFailure(null);
    try {
      const found = takePreview(key) ?? (await previewEntry(key));
      if (found.kind === 'challenge') {
        router.replace(quizRoomChallengeHref('inviteKey' in key ? { key: key.inviteKey } : { code: 'code' in key ? key.code : '' }));
        return;
      }
      if ('inviteKey' in key) {
        await enter(() => session.join(key));
        return;
      }
      if (found.room.id === readPlace(mmkvKeyValue)?.roomId) {
        // This phone's own room: straight back to its place, whatever the room is doing.
        await enter(() => session.join(key));
        return;
      }
      if (found.room.state !== 'open') {
        setFailure(found.room.state === 'full' ? 'quiz_room_full' : 'quiz_room_playing');
        return;
      }
      const held = rememberedIdentity(mmkvKeyValue);
      setIdentity({ icon: freeIcon(held.icon, found.room.takenIcons), name: held.name ?? '' });
      setRoom(found.room);
    } catch (error) {
      setFailure(failureOf(error) ?? 'unknown');
    }
  }, [key, enter, session, setFailure]);

  useEffect(() => {
    if (!started.current) {
      started.current = true;
      void open();
    }
  }, [open]);

  const dialog = <SwitchRoomDialog {...entry.switchDialog} testID="join-room-switch" />;

  const reason = entry.failure === null ? null : goneReasonOf(entry.failure);
  if (reason !== null) {
    const again = reason === 'playing' || reason === 'full' || reason === 'tooManyTries';
    return (
      <RoomGoneNotice
        closeLabel={t('quizRooms.join.back')}
        onClose={back}
        primary={
          again
            ? { label: t('quizRooms.join.retry'), onPress: () => void open() }
            : { label: t('quizRooms.gone.otherCode'), onPress: () => router.replace(quizRoomHref.find) }
        }
        reason={reason}
        secondary={{ label: t('quizRooms.create.action'), onPress: () => router.replace(quizRoomHref.create) }}
        testID="join-room-gone"
      />
    );
  }

  const error = entry.failure === null ? null : <RoomErrorText testID="join-room-error" text={t(inlineFailureKey(entry.failure))} />;

  if (room === null) {
    return (
      <RoomPage
        footer={
          error === null ? undefined : (
            <>
              {error}
              <RoomActionButton label={t('quizRooms.join.retry')} onPress={() => void open()} testID="join-room-retry" />
            </>
          )
        }
        header={<RoomTopBar onBack={back} testID="join-room-bar" title={t('quizRooms.join.title')} />}
        overlay={dialog}
        testID="join-room"
      >
        {error === null ? <RoomPlaceholder testID="join-room-loading" /> : null}
      </RoomPage>
    );
  }

  const isPublic = room.visibility === 'public';
  const roomTitle = t('quizRooms.room.title', { name: memberDisplayName(isPublic ? null : room.host.name, t(`quizRooms.icon.${room.host.icon}`)) });
  const count = { n: formatNumber(room.memberCount, locale), limit: formatNumber(room.memberLimit, locale) };
  const join = () => {
    const name = identity.name.trim();
    void enter(() => session.join(key, { icon: identity.icon, name: isPublic || name.length === 0 ? undefined : name }));
  };

  return (
    <RoomPage
      footer={
        <>
          {error}
          <RoomActionButton
            disabled={entry.busy}
            label={t(entry.busy ? 'quizRooms.find.joining' : 'quizRooms.join.enter')}
            onPress={join}
            testID="join-room-submit"
          />
        </>
      }
      header={
        <RoomTopBar
          onBack={back}
          subtitle={isPublic ? t('quizRooms.join.count', count) : undefined}
          testID="join-room-bar"
          title={isPublic ? roomTitle : t('quizRooms.join.title')}
        />
      }
      overlay={dialog}
      testID="join-room"
    >
      <JoinForm
        code={'code' in key ? <CodeField label={t('quizRooms.find.codeLabel')} onChangeText={() => undefined} readOnly testID="join-room-code" value={key.code} /> : undefined}
        found={isPublic ? undefined : t('quizRooms.join.found', { room: roomTitle, ...count })}
        icon={identity.icon}
        isPublic={isPublic}
        name={identity.name}
        onIconChange={(icon) => setIdentity((current) => ({ ...current, icon }))}
        onNameChange={(name) => setIdentity((current) => ({ ...current, name }))}
        taken={room.takenIcons}
        testID="join-room-form"
      />
    </RoomPage>
  );
}
