import { useCallback, useEffect, type ComponentRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type ScrollView } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { QuizCredit } from '@/features/quiz/components/QuizCredit';
import { SceneHeader } from '@/shared/ui/SceneHeader';

import { useRoomLayout } from '../hooks/useRoomLayout';
import { useTimerPlacement } from '../hooks/useTimerPlacement';
import { useCountdownSound } from '../sound/useCountdownSound';
import { NextQuestionBar } from './NextQuestionBar';
import { RevealPanel } from './RevealPanel';
import { RoomPage } from './RoomPage';
import { RoomQuestion } from './RoomQuestion';
import { TimerRing } from './TimerRing';
import type { RoomAnswerMarkView, RoomQuestionOptionView } from './types';

const PINNED_TIMER = 56;
/** How long the server shows an answer before the next question (the contract §5). */
const REVEAL_MS = 4_000;

export type QuestionStageView = {
  /** Changes with every question (and when one starts again), so the page goes back to its top. */
  key: string;
  /** The question's own key in its bank: the credit is read from it. */
  questionKey: string;
  category: string;
  difficulty: number;
  text: string;
  options: readonly RoomQuestionOptionView[];
  startsAtMs: number;
  closesAtMs: number;
};

export type QuestionReveal = {
  rightPosition: number;
  verdict: 'right' | 'wrong' | 'none';
  /** «أصاب ٣ من ٥». */
  line: string;
  /** When the next thing comes, and what it is («السؤال التالي بعد لحظات»). Left out when the reader presses on (a challenge). */
  next?: { atMs: number | null; label: string };
};

/**
 * A question on screen (frames QuizRoomQuestion, Fastest, Reveal, Landscape, Expanded), for a room and for a challenge: the top
 * bar with the question's number and the score, the card, the countdown under it, and the options. One tap answers. While a
 * question is open one countdown is always in view: when any part of the big ring is out of sight, the same one stands in the
 * top bar (the developer's rule, 24 Dec 2026). The reveal puts the verdict above the card and the Dorar credit under the options.
 */
export function QuestionStage({
  view,
  number,
  total,
  scoreLine,
  chosen,
  answers,
  answeredLabel,
  lockedWrong = false,
  reveal,
  now,
  onAnswer,
  leadingLabel,
  onClose,
  action,
  overlay,
  testID = 'question-stage',
}: {
  view: QuestionStageView;
  number: number;
  total: number;
  scoreLine: string;
  chosen: number | null;
  /** Everyone in the room; empty in a challenge. */
  answers: readonly RoomAnswerMarkView[];
  answeredLabel: string;
  lockedWrong?: boolean;
  reveal: QuestionReveal | null;
  now: () => number;
  /** Left out while the question takes no answer. */
  onAnswer?: (position: number) => void;
  leadingLabel: string;
  onClose: () => void;
  /** The challenge's «السؤال التالي», or its way out when the time is up and the server cannot be reached. */
  action?: ReactNode;
  overlay?: ReactNode;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const { layout, fontScale } = useRoomLayout();
  const open = reveal === null;
  const { onMeasure, pinned, slotRef, viewportRef } = useTimerPlacement<ComponentRef<typeof View>, ComponentRef<typeof ScrollView>>(open);
  useCountdownSound({ closesAtMs: view.closesAtMs, now, open });
  const spokenLeft = useCallback((seconds: number) => t('quizRooms.timer.left', { count: seconds }), [t]);

  // A new question, or its reveal, starts at the top of the page, whatever was scrolled before.
  useEffect(() => {
    viewportRef.current?.scrollTo?.({ animated: false, y: 0 });
    onMeasure();
  }, [view.key, open, onMeasure, viewportRef]);

  return (
    <RoomPage
      footer={
        reveal === null ? action : reveal.next !== undefined ? (
          <NextQuestionBar endsMs={reveal.next.atMs} label={reveal.next.label} now={now} startsMs={reveal.next.atMs === null ? 0 : reveal.next.atMs - REVEAL_MS} testID={`${testID}-next`} />
        ) : (
          action
        )
      }
      header={
        <SceneHeader
          centered
          leading="close"
          leadingLabel={leadingLabel}
          onLeading={onClose}
          subtitle={scoreLine}
          testID={`${testID}-header`}
          title={t('quizRooms.room.question', { number: formatNumber(number, locale), total: formatNumber(total, locale) })}
          titleLines={1}
          titleSize={24}
          trailing={
            pinned ? (
              // The bar keeps its height with the ring in it, so pinning never moves what it was measured against.
              <View style={{ alignItems: 'center', height: 44, justifyContent: 'center', width: 44 }}>
                <TimerRing
                  announce={false}
                  closesAtMs={view.closesAtMs}
                  now={now}
                  size={PINNED_TIMER}
                  spokenLeft={spokenLeft}
                  startsAtMs={view.startsAtMs}
                  testID={`${testID}-timer-pinned`}
                />
              </View>
            ) : undefined
          }
        />
      }
      onMeasure={onMeasure}
      overlay={overlay}
      testID={testID}
      viewportRef={viewportRef}
    >
      <RoomQuestion
        answeredLabel={answeredLabel}
        answers={answers}
        category={view.category}
        chosen={chosen}
        closesAtMs={view.closesAtMs}
        difficulty={Math.min(3, Math.max(1, view.difficulty)) as 1 | 2 | 3}
        fontScale={fontScale}
        footer={reveal === null ? undefined : <QuizCredit questionKey={view.questionKey} align="start" testID={`${testID}-credit`} />}
        layout={layout}
        lockedLine={t('quizRooms.room.lockedLine')}
        lockedTitle={t('quizRooms.room.lockedOut')}
        lockedWrong={lockedWrong}
        now={now}
        onSelect={onAnswer}
        onTimerLayout={onMeasure}
        options={view.options}
        phase={reveal === null ? 'open' : 'reveal'}
        rightPosition={reveal?.rightPosition ?? null}
        spokenLeft={spokenLeft}
        startsAtMs={view.startsAtMs}
        testID={`${testID}-question`}
        text={view.text}
        timerPinned={pinned}
        timerRef={slotRef}
        verdict={reveal === null ? undefined : <RevealPanel headline={t(`quizRooms.reveal.${reveal.verdict}`)} line={reveal.line} verdict={reveal.verdict} />}
      />
    </RoomPage>
  );
}
