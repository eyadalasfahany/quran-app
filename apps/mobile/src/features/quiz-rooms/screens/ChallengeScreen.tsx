import * as Haptics from 'expo-haptics';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Share } from 'react-native';
import { useStore } from 'zustand';

import { formatNumber, useLocale } from '@/core/i18n';
import { goBackOr } from '@/core/navigation/go-back';
import { useTheme } from '@/core/theme';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import { UiText } from '@/shared/ui/UiText';
import { V2GroupTitle } from '@/shared/ui/V2GroupTitle';

import { CountdownNumber } from '../components/CountdownNumber';
import { QuestionStage } from '../components/QuestionStage';
import { RankingList } from '../components/RankingList';
import { RoomActionButton } from '../components/RoomActionButton';
import { RoomCodeDigits } from '../components/RoomCodeDigits';
import { RoomErrorText } from '../components/RoomErrorText';
import { RoomGoneNotice } from '../components/RoomGoneNotice';
import { RoomPage } from '../components/RoomPage';
import { RoomPlaceholder } from '../components/RoomPlaceholder';
import { RoomScene } from '../components/RoomScene';
import { ShareLinkButton } from '../components/ShareLinkButton';
import type { RoomIconName } from '../components/types';
import { memberDisplayName } from '../copy/member-name';
import type { ChallengeActionResult } from '../data/challenge-session';
import { goneReasonOf, inlineFailureKey } from '../data/failure-copy';
import { useSecondsLeft } from '../data/hooks/useSecondsLeft';
import { getChallengeSession } from '../data/instance';
import type { RoomFailure } from '../data/types';
import { roomShareUrl } from './RoomScreen';

type ChallengeParams = { code?: string; key?: string };

/** What the challenge's creator plays (the contract §6); the server decides, and this is only said before it exists. */
const QUESTIONS = 10;

/**
 * «تحدَّ صديقك» (frame QuizChallenge): the same ten questions for each friend, each in their own time, once. Opened from the quiz
 * home it goes back to the challenge this phone has, or offers a new one; opened by a code or a link it joins that one. The
 * questions look as they do in a room, with the same countdown; the next one comes when the player asks for it. At the end:
 * the result, the code and the link to share, and who has played.
 */
export function ChallengeScreen() {
  const { t } = useTranslation();
  const locale = useLocale();
  const { colors } = useTheme();
  const params = useLocalSearchParams<ChallengeParams>();
  const session = getChallengeSession();
  const view = useStore(session.store, (state) => state.view);
  const answerPosition = useStore(session.store, (state) => state.answerPosition);
  const answerState = useStore(session.store, (state) => state.answerState);
  const byParam = Boolean(params.key) || Boolean(params.code);
  const [opening, setOpening] = useState(true);
  /** False until the challenge of the code or link is here: an older one on this phone is not shown in its place. */
  const [here, setHere] = useState(!byParam);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<RoomFailure | null>(null);
  const [lastSeen, setLastSeen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const started = useRef(false);

  const attempt = view?.attempt ?? null;
  const open = attempt?.status === 'question';
  const startsIn = useSecondsLeft(open && attempt !== null ? attempt.startsAtMs : null);
  const closesIn = useSecondsLeft(open && attempt !== null ? attempt.closesAtMs : null);
  const now = useCallback(() => session.serverNow(), [session]);

  const start = useCallback(async () => {
    setFailure(null);
    setOpening(true);
    const { key, code } = params;
    if (typeof key === 'string' && key.length > 0) {
      const result = await session.join({ inviteKey: key });
      setHere(result.ok);
      setFailure(result.ok ? null : result.failure);
    } else if (typeof code === 'string' && code.length > 0) {
      const result = await session.join({ code });
      setHere(result.ok);
      setFailure(result.ok ? null : result.failure);
    } else if (session.store.getState().view === null) {
      await session.resume();
      const state = session.store.getState();
      setFailure(state.view === null && state.lastFailure !== 'quiz_challenge_not_found' ? state.lastFailure : null);
    } else {
      await session.refresh();
    }
    setOpening(false);
  }, [params, session]);

  useEffect(() => {
    if (!started.current) {
      started.current = true;
      void start();
    }
  }, [start]);

  // Time ran out with no answer: the server closes the question and shows the right one.
  useEffect(() => {
    if (open && closesIn === 0 && answerState === 'none') {
      void session.answer(null);
    }
  }, [open, closesIn, answerState, session]);

  const run = async (request: () => Promise<ChallengeActionResult>) => {
    if (busy) {
      return;
    }
    setBusy(true);
    setFailure(null);
    const result = await request();
    setBusy(false);
    setFailure(result.ok ? null : result.failure);
  };

  const goHome = () => goBackOr('/quiz');
  const closeLabel = t('quizRooms.join.back');
  const iconName = (icon: RoomIconName) => t(`quizRooms.icon.${icon}`);
  const error = failure === null ? null : <RoomErrorText testID="challenge-error" text={t(inlineFailureKey(failure))} />;
  const newChallenge = () => {
    setHere(true);
    // The old result stays until the new challenge is there, so a bad connection loses nothing.
    setLastSeen(false);
    void run(() => session.create());
  };

  const gone = failure === null ? null : goneReasonOf(failure);
  if (gone !== null) {
    return (
      <RoomGoneNotice
        closeLabel={closeLabel}
        onClose={goHome}
        primary={{ label: t('quizRooms.challenge.newAction'), onPress: newChallenge }}
        reason={gone === 'notFound' || gone === 'removed' ? 'challengeEnded' : gone}
        secondary={{ label: t('quizRooms.gone.otherCode'), onPress: goHome }}
        testID="challenge-gone"
      />
    );
  }

  if (view === null || attempt === null || !here) {
    return (
      <RoomPage
        footer={
          opening ? undefined : (
            <>
              {error}
              {byParam ? (
                <RoomActionButton label={t('quizRooms.join.retry')} onPress={() => void start()} testID="challenge-retry" />
              ) : (
                <RoomActionButton disabled={busy} label={t('quizRooms.challenge.create')} onPress={() => void run(() => session.create())} testID="challenge-create" />
              )}
            </>
          )
        }
        scene={
          <RoomScene
            closeLabel={closeLabel}
            detail={t('quizRooms.challenge.newLine', {
              questions: t('quizRooms.summary.questions', { count: QUESTIONS, number: formatNumber(QUESTIONS, locale) }),
            })}
            eyebrow={t('quizRooms.challenge.title')}
            leading="back"
            onClose={goHome}
            testID="challenge-new"
            title={t('quizRooms.challenge.newTitle')}
            top={190}
          />
        }
        testID="challenge"
      >
        {opening ? <RoomPlaceholder testID="challenge-placeholder" /> : null}
      </RoomPage>
    );
  }

  const { challenge } = view;
  const total = formatNumber(challenge.questionCount, locale);

  if (attempt.status === 'ready') {
    const host = memberDisplayName(challenge.host.name, iconName(challenge.host.icon));
    return (
      <RoomPage
        footer={
          <>
            {error}
            <RoomActionButton disabled={busy} label={t('quizRooms.challenge.start')} onPress={() => void run(() => session.next())} testID="challenge-start" />
          </>
        }
        scene={
          <RoomScene
            closeLabel={closeLabel}
            detail={t('quizRooms.challenge.readyLine', {
              questions: t('quizRooms.summary.questions', { count: challenge.questionCount, number: total }),
              seconds: t('quizRooms.summary.seconds', { count: challenge.seconds, number: formatNumber(challenge.seconds, locale) }),
            })}
            eyebrow={t('quizRooms.challenge.from', { name: host })}
            leading="back"
            onClose={goHome}
            testID="challenge-ready"
            title={t('quizRooms.challenge.ready')}
            top={190}
          />
        }
        testID="challenge"
      />
    );
  }

  const confirmLeave = (
    <ConfirmDialog
      cancelLabel={t('quizRooms.confirm.stay')}
      confirmLabel={t('quizRooms.confirm.leaveConfirm')}
      message={t('quizRooms.challenge.leaveLine')}
      onCancel={() => setLeaving(false)}
      onConfirm={() => {
        setLeaving(false);
        goHome();
      }}
      testID="challenge-leave"
      title={t('quizRooms.challenge.leaveTitle')}
      visible={leaving}
    />
  );

  if (open && attempt.questionIndex === 0 && startsIn !== null && startsIn > 0) {
    return (
      <RoomPage
        scene={
          <RoomScene
            closeLabel={closeLabel}
            eyebrow={t('quizRooms.challenge.ready')}
            eyebrowSize={15}
            gap={0}
            onClose={() => setLeaving(true)}
            testID="challenge-countdown"
            title={<CountdownNumber value={Math.min(3, startsIn)} />}
            top={170}
          />
        }
        overlay={confirmLeave}
        testID="challenge"
      />
    );
  }

  const last = attempt.status === 'finished';
  if (attempt.question !== null && !(last && (lastSeen || attempt.reveal === null))) {
    const { question, reveal } = attempt;
    return (
      <QuestionStage
        action={
          <>
            {error}
            <RoomActionButton
              disabled={busy}
              label={t(last ? 'quizRooms.challenge.ranking' : 'quizRooms.challenge.next')}
              onPress={() => (last ? setLastSeen(true) : void run(() => session.next()))}
              testID="challenge-next"
            />
          </>
        }
        answeredLabel=""
        answers={[]}
        chosen={reveal === null ? answerPosition : reveal.position}
        leadingLabel={t('quizRooms.actions.leave')}
        now={now}
        number={attempt.questionIndex + 1}
        onAnswer={
          reveal === null && answerState === 'none'
            ? (position) => {
                void Haptics.selectionAsync().catch(() => undefined);
                void session.answer(position);
              }
            : undefined
        }
        onClose={() => (last ? goHome() : setLeaving(true))}
        overlay={confirmLeave}
        reveal={
          reveal === null
            ? null
            : {
                rightPosition: reveal.rightPosition,
                verdict: reveal.position === null ? 'none' : reveal.correct ? 'right' : 'wrong',
                line: t('quizRooms.results.right', { count: attempt.score, number: formatNumber(attempt.score, locale), total }),
              }
        }
        scoreLine={t('quizRooms.room.score', { score: formatNumber(attempt.score, locale) })}
        testID="challenge-question"
        total={challenge.questionCount}
        view={{
          category: question.categoryName,
          closesAtMs: attempt.closesAtMs,
          difficulty: question.difficulty,
          key: `${challenge.id}:${attempt.questionIndex}`,
          options: question.options,
          startsAtMs: attempt.startsAtMs,
          text: question.text,
        }}
      />
    );
  }

  const seconds = Math.round(attempt.answerMs / 1000);
  const share = () => {
    void Share.share({ message: t('quizRooms.challenge.shareText', { url: roomShareUrl(challenge.inviteKey) }) }).catch(() => undefined);
  };
  return (
    <RoomPage
      footer={<RoomActionButton disabled={busy} label={t('quizRooms.challenge.newAction')} onPress={newChallenge} testID="challenge-again" tone="plain" />}
      scene={
        <RoomScene
          action={<ShareLinkButton label={t('quizRooms.challenge.share')} onPress={share} testID="challenge-share" />}
          closeLabel={closeLabel}
          eyebrow={t('quizRooms.challenge.title')}
          leading="back"
          note={t('quizRooms.challenge.result', {
            right: t('quizRooms.results.right', { count: attempt.score, number: formatNumber(attempt.score, locale), total }),
            time: t('quizRooms.summary.seconds', { count: seconds, number: formatNumber(seconds, locale) }),
          })}
          onClose={goHome}
          testID="challenge-result"
          title={<RoomCodeDigits code={challenge.code} testID="challenge-code" />}
        />
      }
      testID="challenge"
    >
      <UiText align="center" style={{ color: colors.inkMuted, fontSize: 13, lineHeight: 24 }} variant="caption">
        {t('quizRooms.challenge.once')}
      </UiText>
      <V2GroupTitle title={t('quizRooms.challenge.played')} tone="gold" />
      <RankingList
        iconName={iconName}
        rows={(view.ranking ?? []).map((row) => ({ ...row, isMe: row.seat === attempt.seat, left: false }))}
        testID="challenge-ranking"
      />
    </RoomPage>
  );
}
