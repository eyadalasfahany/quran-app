import * as Haptics from 'expo-haptics';
import { useIsFocused, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { BackHandler, Share, View } from 'react-native';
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
/** How often a question whose time is up is asked for while the server cannot be reached (ours). */
const STUCK_POLL_MS = 3_000;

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
  const focused = useIsFocused();
  const byParam = Boolean(params.key) || Boolean(params.code);
  const [opening, setOpening] = useState(true);
  /** False until the challenge of the code or link is here: an older one on this phone is not shown in its place. */
  const [here, setHere] = useState(!byParam);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<RoomFailure | null>(null);
  /** The failure came from opening the screen, so trying again opens it again; otherwise it makes the challenge again. */
  const [openFailed, setOpenFailed] = useState(false);
  const [lastSeen, setLastSeen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const started = useRef(false);
  const confirmed = useRef(false);

  const attempt = view?.attempt ?? null;
  const open = attempt?.status === 'question';
  const now = useCallback(() => session.serverNow(), [session]);
  const startsIn = useSecondsLeft(open && attempt !== null ? attempt.startsAtMs : null, now);
  const closesIn = useSecondsLeft(open && attempt !== null ? attempt.closesAtMs : null, now);
  /** The time is up and the server could not be reached: the person asks again. */
  const stuck = open && closesIn === 0 && (answerState === 'late' || answerState === 'failed');

  const start = useCallback(async () => {
    setFailure(null);
    setOpening(true);
    const { key, code } = params;
    let failed: RoomFailure | null = null;
    if (key || code) {
      const result = await session.join(key ? { inviteKey: key } : { code: code ?? '' });
      setHere(result.ok);
      failed = result.ok ? null : result.failure;
    } else if (session.store.getState().view === null) {
      await session.resume();
      const state = session.store.getState();
      failed = state.view === null && state.lastFailure !== 'quiz_challenge_not_found' ? state.lastFailure : null;
    } else {
      await session.refresh();
    }
    setFailure(failed);
    setOpenFailed(failed !== null);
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

  // …and with no connection it is asked again until the server says what became of it.
  useEffect(() => {
    if (!stuck) {
      return undefined;
    }
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    // Each try waits for the last one's reply, so slow replies never pile up.
    const wait = () => {
      timer = setTimeout(() => {
        void session.refresh().then(() => {
          if (!stopped) {
            wait();
          }
        });
      }, STUCK_POLL_MS);
    };
    wait();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [stuck, session]);

  const inQuestion = attempt !== null && here && (attempt.status === 'question' || attempt.status === 'reveal');
  useEffect(() => {
    if (!inQuestion || !focused) {
      return undefined;
    }
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setLeaving(true);
      return true;
    });
    return () => subscription.remove();
  }, [inQuestion, focused]);

  const run = async (request: () => Promise<ChallengeActionResult>) => {
    if (busy) {
      return;
    }
    setBusy(true);
    setFailure(null);
    setOpenFailed(false);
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
              {openFailed ? (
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

  // Drawn beside the stage, not inside it, and the screen is left once it has gone (see RoomScreen).
  const confirmLeave = (
    <ConfirmDialog
      cancelLabel={t('quizRooms.confirm.stay')}
      confirmLabel={t('quizRooms.confirm.leaveConfirm')}
      message={t('quizRooms.challenge.leaveLine')}
      onCancel={() => setLeaving(false)}
      onConfirm={() => {
        confirmed.current = true;
        setLeaving(false);
      }}
      onHidden={() => {
        if (confirmed.current) {
          confirmed.current = false;
          goHome();
        }
      }}
      testID="challenge-leave"
      title={t('quizRooms.challenge.leaveTitle')}
      visible={leaving}
    />
  );

  const stage = (): ReactNode => {
  if (open && attempt.questionIndex === 0 && startsIn !== null && startsIn > 1) {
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
        testID="challenge"
      />
    );
  }

  const last = attempt.status === 'finished';
  if (attempt.question !== null && !(last && (lastSeen || attempt.reveal === null))) {
    const { question, reveal } = attempt;
    return (
      <QuestionStage
        action={reveal === null && !stuck ? undefined : (
          <>
            {error}
            {stuck ? <RoomErrorText testID="challenge-stuck" text={t(inlineFailureKey('offline'))} /> : null}
            <RoomActionButton
              disabled={busy}
              label={t(stuck ? 'quizRooms.join.retry' : last ? 'quizRooms.challenge.ranking' : 'quizRooms.challenge.next')}
              onPress={() => (stuck ? void session.refresh() : last ? setLastSeen(true) : void run(() => session.next()))}
              testID="challenge-next"
            />
          </>
        )}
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
          questionKey: attempt.question.key,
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
  };

  return (
    <View style={{ flex: 1 }}>
      {stage()}
      {confirmLeave}
    </View>
  );
}
