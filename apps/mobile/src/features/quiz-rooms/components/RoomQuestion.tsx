import { useCallback, type ReactNode, type Ref, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import type { HostInstance } from 'react-native';
import { View } from 'react-native';

import type { QuizDifficulty } from '@/features/quiz/data/types';
import { QuizOption, type QuizOptionState } from '@/features/quiz/components/QuizOption';
import { QuizQuestionCard } from '@/features/quiz/components/QuizQuestionCard';

import { timerSize, type QuestionLayout } from '../copy/timer';

import { AnswerStatusStrip } from './AnswerStatusStrip';
import { LockedQuestionNote } from './LockedQuestionNote';
import { MemberAvatar } from './MemberAvatar';
import { TimerRing } from './TimerRing';
import type { RoomAnswerMarkView, RoomQuestionOptionView } from './types';

/** The host instance a View's ref receives (the slot is measured in the window by the screen). */
type HostNode = HostInstance;

export type RoomQuestionPhase = 'open' | 'reveal';

/**
 * The question on screen in a room (frames QuizRoomQuestion, Fastest, Reveal, Landscape, Expanded). The question card, the
 * countdown ring centred under it while the question is open, the options and who has answered.
 *
 * The countdown is always on screen, either here (the big ring) or pinned in the top bar (`timerPinned`, decided by the
 * screen from where this slot is measured). The slot keeps its place either way: `timerRef` and `onTimerLayout` let the
 * screen measure it. Landscape puts the card and ring first, so in RTL they stand at the reading start, and the options after.
 *
 * States: `open` (a tap is the answer; `chosen` marks it), `lockedWrong` (the «الأسرع» mode after a wrong answer: the wrong
 * choice is shown and nothing can be tapped), and `reveal` (the right option is marked and says so, the reader's wrong
 * choice too, the members who were right stand on the right option, `verdict` sits above the card and `footer` under the
 * options). The right answer is passed only with `rightPosition`, in the reveal.
 */
export function RoomQuestion({
  layout,
  fontScale = 1,
  category,
  difficulty,
  text,
  options,
  phase,
  chosen,
  lockedWrong = false,
  rightPosition = null,
  startsAtMs,
  closesAtMs,
  now,
  spokenLeft,
  answers,
  answeredLabel,
  lockedTitle = '',
  lockedLine = '',
  onSelect,
  verdict,
  footer,
  timerPinned = false,
  timerRef,
  onTimerLayout,
  testID = 'room-question',
}: {
  layout: QuestionLayout;
  fontScale?: number;
  category: string;
  difficulty: QuizDifficulty;
  text: string;
  options: readonly RoomQuestionOptionView[];
  phase: RoomQuestionPhase;
  /** The reader's own answer, by position, or null. */
  chosen: number | null;
  /** «الأسرع» only: the reader answered wrong, so they are out of this question. */
  lockedWrong?: boolean;
  /** Known only in the reveal. */
  rightPosition?: number | null;
  startsAtMs: number;
  closesAtMs: number;
  now: () => number;
  spokenLeft: (seconds: number) => string;
  answers: readonly RoomAnswerMarkView[];
  answeredLabel: string;
  /** The «انتظر السؤال التالي» note in the fastest mode after a wrong answer, and its line. */
  lockedTitle?: string;
  lockedLine?: string;
  onSelect?: (position: number) => void;
  /** The verdict («أحسنت» and how many got it), above the card in the reveal. */
  verdict?: ReactNode;
  /** The Dorar credit and the next-question bar, under the options in the reveal. */
  footer?: ReactNode;
  /** True while the big ring is out of view: the screen shows the same countdown in the top bar. */
  timerPinned?: boolean;
  timerRef?: RefObject<HostNode | null>;
  onTimerLayout?: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const large = layout === 'expanded';
  const revealed = phase === 'reveal';
  const inputsOpen = !revealed && !lockedWrong && onSelect !== undefined;
  const rightMembers = answers.filter((member) => member.correct === true);
  const setSlot = useCallback(
    (node: HostNode | null) => {
      if (timerRef !== undefined) {
        timerRef.current = node;
      }
    },
    [timerRef],
  );

  const stateOf = (position: number): QuizOptionState => {
    if (revealed) {
      if (position === rightPosition) return 'right';
      if (position === chosen) return 'wrong';
      return 'idle';
    }
    if (lockedWrong) return position === chosen ? 'wrong' : 'idle';
    return position === chosen ? 'selected' : 'idle';
  };

  const optionList = (
    <View style={{ gap: 12 }}>
      {options.map((option) => {
        const state = stateOf(option.position);
        const onRight = revealed && option.position === rightPosition;
        const settled = revealed || lockedWrong;
        return (
          <QuizOption
            dimmed={settled && state === 'idle'}
            key={option.position}
            chosen={revealed && option.position === chosen && option.position === rightPosition}
            large={large}
            marks={
              onRight && rightMembers.length > 0 ? (
                <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ flexDirection: 'row', gap: 4 }}>
                  {rightMembers.map((member) => (
                    <MemberAvatar icon={member.icon} key={member.seat} size={28} />
                  ))}
                </View>
              ) : undefined
            }
            onPress={inputsOpen ? () => onSelect?.(option.position) : undefined}
            state={state}
            subtitle={state === 'right' || state === 'wrong' ? (state === 'right' ? t('quiz.option.right') : t('quiz.option.wrong')) : undefined}
            wrongTone="rose"
            testID={`${testID}-option-${option.position}`}
            text={option.text}
          />
        );
      })}
      {revealed ? null : lockedWrong ? (
        <LockedQuestionNote line={lockedLine} testID={`${testID}-locked`} title={lockedTitle} />
      ) : answers.length === 0 ? null : (
        <AnswerStatusStrip members={answers} countLabel={answeredLabel} revealed={false} testID={`${testID}-answers`} />
      )}
      {revealed && footer ? <View style={{ gap: 14, marginTop: 8 }}>{footer}</View> : null}
    </View>
  );

  const card = (
    <QuizQuestionCard category={category} difficulty={difficulty} large={large} surface="plain" testID={`${testID}-card`} text={text} />
  );
  const size = timerSize(layout, text, fontScale);
  // The slot holds the ring's place even when the ring is pinned, so the screen can measure where it would be.
  const ring = revealed ? null : (
    <View
      onLayout={onTimerLayout}
      ref={setSlot as Ref<HostNode>}
      style={{ alignItems: 'center', height: size, justifyContent: 'center', width: '100%' }}
      testID={`${testID}-slot`}
    >
      {timerPinned ? null : (
        <TimerRing
          closesAtMs={closesAtMs}
          now={now}
          size={size}
          spokenLeft={spokenLeft}
          startsAtMs={startsAtMs}
          testID={`${testID}-timer`}
        />
      )}
    </View>
  );

  const head = revealed && verdict ? <View>{verdict}</View> : null;

  if (layout === 'landscape') {
    return (
      <View style={{ flexDirection: 'row', gap: 16 }} testID={testID}>
        <View style={{ alignItems: 'center', flex: 1, gap: 12 }}>
          {head}
          {card}
          {ring}
        </View>
        <View style={{ flex: 1 }}>{optionList}</View>
      </View>
    );
  }

  return (
    <View style={{ gap: 16 }} testID={testID}>
      {head}
      {card}
      {ring}
      {optionList}
    </View>
  );
}
