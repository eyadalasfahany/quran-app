import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BackHandler, Share, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatNumber, useLocale } from '@/core/i18n';
import { goBackOr } from '@/core/navigation/go-back';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';

import { CountdownStage } from '../components/CountdownStage';
import { IdentitySheet } from '../components/IdentitySheet';
import { QuestionStage } from '../components/QuestionStage';
import { ReconnectingPill } from '../components/ReconnectingPill';
import { ResultsActions } from '../components/ResultsActions';
import { RoomGoneNotice } from '../components/RoomGoneNotice';
import { RoomHowToSheet } from '../components/RoomHowToSheet';
import { RoomLobby } from '../components/RoomLobby';
import { RoomOptionsSheet } from '../components/RoomOptionsSheet';
import { RoomPage } from '../components/RoomPage';
import { RoomPlaceholder } from '../components/RoomPlaceholder';
import { RoomResults } from '../components/RoomResults';
import { RoomTopBar } from '../components/RoomTopBar';
import { RoomWinner } from '../components/RoomWinner';
import type { RoomIconName, RoomOptionsView } from '../components/types';
import { optionsLine } from '../copy/options-line';
import { inlineFailureKey } from '../data/failure-copy';
import { useRoom } from '../data/hooks/useRoom';
import { useRoomLifecycle } from '../data/hooks/useRoomLifecycle';
import { useSecondsLeft } from '../data/hooks/useSecondsLeft';
import { getRoomSession } from '../data/instance';
import type { ActionFailure, ActionResult } from '../data/room-session';
import type { RoomGame } from '../data/types';
import { nameOf, toAnswerMarks, toMemberViews, toOptionsView, toRankViews, toTeamScoreViews } from '../data/view-models';
import { useDelayedReconnecting } from '../hooks/useDelayedReconnecting';
import { useDuaAyah } from '../hooks/useDuaAyah';
import { useRoomCategories } from '../hooks/useRoomCategories';
import { quizRoomHref } from '../routes';
import { iconItemsFor } from './useRoomIdentity';

/** The share link of a room or a challenge (the contract §7). The key is after the «#», so no server ever sees it in a request. */
export function roomShareUrl(inviteKey: string): string {
  return `https://taybah-app.com/room#${inviteKey}`;
}

/** The question on screen: a new one, or the same one started again, has another key. */
function questionKey(game: RoomGame): string {
  return `${game.number}:${game.questionIndex}:${game.startsAtMs}`;
}

type Dialog = { kind: 'leave' } | { kind: 'close' } | { kind: 'remove'; seat: number };
type Sheet = 'identity' | 'options' | 'howTo';

/**
 * The room (frames QuizRoomLobby to QuizRoomClosed): one screen that follows the room's status. The lobby, the countdown before
 * the first question, the question and its reveal, the results or the winner, and the notice when the room is gone. Leaving,
 * closing and removing ask first, and Android's back asks the same as the close button. The clock is always the server's.
 */
export function RoomScreen({ joinedNow = false }: { joinedNow?: boolean }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const insets = useSafeAreaInsets();
  const session = getRoomSession();
  const phase = useRoom((state) => state.phase);
  const room = useRoom((state) => state.room);
  const me = useRoom((state) => state.me);
  const goneReason = useRoom((state) => state.goneReason);
  const connection = useRoom((state) => state.connection);
  const lastResults = useRoom((state) => state.lastResults);
  useRoomLifecycle();
  const reconnecting = useDelayedReconnecting(connection);
  const duaAyah = useDuaAyah();
  const categories = useRoomCategories();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [identity, setIdentity] = useState<{ icon: RoomIconName | null; name: string }>({ icon: null, name: '' });
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<ActionFailure | null>(null);

  const iconName = useCallback((icon: RoomIconName) => t(`quizRooms.icon.${icon}`), [t]);
  const now = useCallback(() => session.serverNow(), [session]);
  const game = room?.game ?? null;
  const beforeFirst = room?.status === 'question' && game !== null && game.questionIndex === 0;
  const startsIn = useSecondsLeft(beforeFirst && game !== null ? game.startsAtMs : null);
  const inRoom = phase === 'in' && room !== null;

  // A place kept from before the app closed comes back here; with none left there is nothing to show.
  useEffect(() => {
    if (phase !== 'idle') {
      return;
    }
    void session.restore().then(() => {
      if (session.store.getState().phase === 'idle') {
        router.replace(quizRoomHref.find);
      }
    });
  }, [phase, session]);

  const isHost = room !== null && me !== null && room.hostSeat === me.seat;
  const inLobby = room?.status === 'lobby';
  // In the lobby the host's close button closes the room (frame QuizRoomLobby); everywhere else it leaves.
  const askToGo = useCallback(() => setDialog({ kind: isHost && inLobby ? 'close' : 'leave' }), [isHost, inLobby]);

  useEffect(() => {
    if (!inRoom) {
      return undefined;
    }
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      askToGo();
      return true;
    });
    return () => {
      subscription.remove();
    };
  }, [inRoom, askToGo]);

  const goHome = () => goBackOr('/quiz');

  /** One request at a time; a failed one is said above the button. */
  const run = async (request: () => Promise<ActionResult>): Promise<boolean> => {
    if (busy) {
      return false;
    }
    setBusy(true);
    setFailure(null);
    const result = await request();
    setBusy(false);
    if (!result.ok) {
      setFailure(result.failure);
    }
    return result.ok;
  };

  if (phase === 'gone' && (goneReason === 'removed' || (goneReason === 'closed' && (room?.status !== 'finished' || lastResults === null)))) {
    const removed = goneReason === 'removed';
    return (
      <RoomGoneNotice
        closeLabel={t('quizRooms.join.back')}
        onClose={goHome}
        primary={{ label: t('quizRooms.create.action'), onPress: () => router.replace(quizRoomHref.create) }}
        reason={removed ? 'removed' : 'closed'}
        secondary={{ label: t('quizRooms.gone.otherCode'), onPress: () => router.replace(quizRoomHref.find) }}
        testID="room-gone"
      />
    );
  }
  if (room === null || me === null) {
    return (
      <RoomPage header={<RoomTopBar onBack={goHome} testID="room-loading-bar" title={t('quizRooms.home.title')} />} testID="room-loading">
        <RoomPlaceholder testID="room-placeholder" />
      </RoomPage>
    );
  }

  const members = room.members;
  const memberViews = toMemberViews(room, me.seat);
  const mine = members.find((member) => member.seat === me.seat);
  const host = members.find((member) => member.seat === room.hostSeat);
  const hostName = host === undefined ? '' : nameOf(host, iconName);
  const options = toOptionsView(room.options);
  const nameFor = (seat: number) => {
    const member = members.find((entry) => entry.seat === seat);
    return member === undefined ? '' : nameOf(member, iconName);
  };

  const leaveNow = () => {
    // The phone leaves at once; the server is told in the background, so a bad connection never holds the person here.
    setDialog(null);
    goHome();
    void session.leave();
  };
  const closeNow = async () => {
    setDialog(null);
    if (await run(() => session.closeRoom())) {
      goHome();
    }
  };
  const confirmDialog = () => {
    if (dialog?.kind === 'leave') {
      leaveNow();
    } else if (dialog?.kind === 'close') {
      void closeNow();
    } else if (dialog?.kind === 'remove') {
      const { seat } = dialog;
      setDialog(null);
      void run(() => session.removeMember(seat));
    }
  };
  const share = () => {
    void Share.share({ message: t('quizRooms.share.text', { url: roomShareUrl(room.inviteKey) }) }).catch(() => undefined);
  };
  const saveOptions = (next: RoomOptionsView) => {
    setSheet(null);
    if (JSON.stringify(next) !== JSON.stringify(options)) {
      void run(() => session.updateOptions({ ...next, categories: [...next.categories] }));
    }
  };
  const openIdentity = () => {
    setIdentity({ icon: mine?.icon ?? null, name: mine?.name ?? '' });
    setSheet('identity');
  };
  const saveIdentity = () => {
    setSheet(null);
    const { icon } = identity;
    if (icon === null) {
      return;
    }
    const name = identity.name.trim();
    void run(() => session.updateMe(room.visibility === 'public' ? { icon } : { icon, name: name.length === 0 ? null : name }));
  };

  const dialogCopy =
    dialog?.kind === 'remove'
      ? { title: t('quizRooms.confirm.removeTitle', { name: nameFor(dialog.seat) }), message: t('quizRooms.confirm.removeMessage'), confirm: t('quizRooms.confirm.removeConfirm') }
      : dialog?.kind === 'close'
        ? { title: t('quizRooms.confirm.closeTitle'), message: t('quizRooms.confirm.closeMessage'), confirm: t('quizRooms.confirm.closeConfirm') }
        : { title: t('quizRooms.confirm.leaveTitle'), message: t('quizRooms.confirm.leaveMessage'), confirm: t('quizRooms.confirm.leaveConfirm') };

  const overlay = (
    <>
      {reconnecting && phase === 'in' ? (
        <View pointerEvents="none" style={{ alignItems: 'center', left: 0, position: 'absolute', right: 0, top: insets.top + 8 }}>
          <ReconnectingPill label={t('quizRooms.room.reconnecting')} testID="room-reconnecting" />
        </View>
      ) : null}
      <RoomHowToSheet initialPart={isHost ? 'create' : 'play'} onDismiss={() => setSheet(null)} visible={sheet === 'howTo'} />
      {sheet === 'options' && inLobby ? (
        <RoomOptionsSheet categories={categories} minMembers={members.length} onClose={() => setSheet(null)} onDone={saveOptions} testID="room-options" value={options} />
      ) : null}
      <IdentitySheet
        doneLabel={t('quizRooms.identity.done')}
        icon={identity.icon}
        iconLabel={t('quizRooms.identity.iconLabel')}
        items={iconItemsFor(iconName, t('quizRooms.identity.taken'), members.filter((member) => member.seat !== me.seat).map((member) => member.icon))}
        name={identity.name}
        nameHelper={t('quizRooms.identity.nameHelper', { name: identity.icon === null ? '' : iconName(identity.icon) })}
        nameLabel={t('quizRooms.identity.nameLabel')}
        namePlaceholder={identity.icon === null ? '' : iconName(identity.icon)}
        onClose={() => setSheet(null)}
        onDone={saveIdentity}
        onIconChange={(icon) => setIdentity((current) => ({ ...current, icon }))}
        onNameChange={(name) => setIdentity((current) => ({ ...current, name }))}
        showName={room.visibility === 'private'}
        testID="room-identity"
        title={t('quizRooms.identity.title')}
        visible={sheet === 'identity' && inLobby}
      />
      <ConfirmDialog
        cancelLabel={dialog?.kind === 'remove' ? t('quizRooms.confirm.cancel') : t('quizRooms.confirm.stay')}
        confirmLabel={dialogCopy.confirm}
        destructive
        message={dialogCopy.message}
        onCancel={() => setDialog(null)}
        onConfirm={confirmDialog}
        testID="room-confirm"
        title={dialogCopy.title}
        visible={dialog !== null}
      />
    </>
  );

  if (room.status === 'lobby') {
    return (
      <RoomLobby
        busy={busy}
        code={room.code}
        error={failure === null ? undefined : t(inlineFailureKey(failure))}
        iconName={iconName}
        isHost={isHost}
        joinedNow={joinedNow}
        members={memberViews}
        onClose={askToGo}
        onEditIdentity={openIdentity}
        onHelp={() => setSheet('howTo')}
        onJoinTeam={(team) => void run(() => session.updateMe({ team }))}
        onOpenOptions={() => setSheet('options')}
        onRemoveMember={(seat) => setDialog({ kind: 'remove', seat })}
        onShare={share}
        onStart={() => void run(() => session.start())}
        onToggleReady={() => void run(() => session.updateMe({ ready: !(mine?.ready ?? false) }))}
        options={options}
        overlay={overlay}
      />
    );
  }

  if (room.status === 'finished') {
    const results = room.results ?? lastResults;
    if (results === null) {
      return <RoomPlaceholder testID="room-placeholder" />;
    }
    const closed = phase === 'gone';
    const rows = toRankViews(results, me.seat, members.map((member) => member.seat));
    const myRow = rows.find((row) => row.isMe);
    const teamScores = toTeamScoreViews(results);
    // The server names no winner when nobody has a right answer.
    const won =
      myRow !== undefined &&
      (teamScores !== null ? results.winningTeam !== null && myRow.team === results.winningTeam : results.winnerSeats.includes(me.seat) && myRow.score > 0);
    const actions = (
      <ResultsActions
        busy={busy}
        closed={closed}
        hostName={hostName}
        isHost={isHost}
        onCloseRoom={() => setDialog({ kind: 'close' })}
        onLeave={closed ? goHome : () => setDialog({ kind: 'leave' })}
        onRematch={() => void run(() => session.rematch())}
        testID="room-results-actions"
      />
    );
    const shared = {
      actions,
      iconName,
      onClose: closed ? goHome : askToGo,
      overlay,
      questionCount: room.options.questionCount,
      rows,
      teamScores,
      winningTeam: results.winningTeam,
    };
    return won && myRow !== undefined ? <RoomWinner {...shared} duaAyah={duaAyah} me={myRow} /> : <RoomResults {...shared} />;
  }

  if (game === null) {
    return <RoomPlaceholder testID="room-placeholder" />;
  }

  if (beforeFirst && startsIn !== null && startsIn > 0) {
    return (
      <CountdownStage
        closeLabel={t('quizRooms.actions.leave')}
        eyebrow={t('quizRooms.room.countdown')}
        icons={members.map((member) => member.icon)}
        onClose={askToGo}
        overlay={overlay}
        seconds={startsIn}
        summary={optionsLine(options, t, locale)}
        testID="room-countdown"
      />
    );
  }

  const fastest = room.options.mode === 'fastest';
  const score = formatNumber(mine?.score ?? 0, locale);
  const revealed = room.status === 'reveal' ? game.reveal : null;
  const myAnswer = revealed?.answers.find((row) => row.seat === me.seat);
  const rightCount = revealed === null ? 0 : revealed.answers.filter((row) => row.correct).length;
  const total = formatNumber(members.length, locale);
  const chosen = revealed === null ? me.answerPosition : (myAnswer?.position ?? null);

  return (
    <QuestionStage
      answeredLabel={t('quizRooms.room.answered', { n: formatNumber(game.answeredSeats.length, locale), total })}
      answers={toAnswerMarks(game, members)}
      chosen={chosen}
      leadingLabel={t('quizRooms.actions.leave')}
      lockedWrong={fastest && revealed === null && me.answerCorrect === false}
      now={now}
      number={game.questionIndex + 1}
      onAnswer={
        revealed === null && me.answerPosition === null
          ? (position) => {
              void Haptics.selectionAsync().catch(() => undefined);
              void session.answer(position);
            }
          : undefined
      }
      onClose={askToGo}
      overlay={overlay}
      reveal={
        revealed === null
          ? null
          : {
              rightPosition: revealed.rightPosition,
              verdict: myAnswer === undefined || myAnswer.position === null ? 'none' : myAnswer.correct ? 'right' : 'wrong',
              line: rightCount === 0 ? t('quizRooms.reveal.lineNone') : t('quizRooms.reveal.line', { n: formatNumber(rightCount, locale), total }),
              next: { atMs: game.nextAtMs, label: t(game.questionIndex + 1 >= game.questionCount ? 'quizRooms.room.lastNext' : 'quizRooms.room.nextIn') },
            }
      }
      scoreLine={t(fastest ? 'quizRooms.room.fastestScore' : 'quizRooms.room.score', { score })}
      testID="room-question"
      total={game.questionCount}
      view={{
        category: game.question.categoryName,
        closesAtMs: game.closesAtMs,
        difficulty: game.question.difficulty,
        key: questionKey(game),
        options: game.question.options,
        startsAtMs: game.startsAtMs,
        text: game.question.text,
      }}
    />
  );
}

