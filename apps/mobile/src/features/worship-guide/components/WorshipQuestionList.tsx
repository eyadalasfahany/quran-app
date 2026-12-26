import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { PrayerGuideSectionLabel } from '@/features/prayer-guide/components/PrayerGuideSectionLabel';
import { V2ListGroup } from '@/shared/ui';

import type { QuestionId } from '../data/questionTexts';
import { WorshipQuestionRow } from './WorshipQuestionRow';

/** A group of questions, each a row that opens to its fatwa (ADR 0157), under an optional label. */
export function WorshipQuestionList({
  questions,
  label,
  testID = 'worship-questions',
  openQuestion,
  onOpenQuestionY,
  onLayoutY,
}: {
  questions: readonly QuestionId[];
  label?: string;
  testID?: string;
  /** The question a deep link opens and scrolls to, when it is in this list. */
  openQuestion?: QuestionId | null;
  /** The focused row's top edge, inside this list. */
  onOpenQuestionY?: (y: number) => void;
  /** This list's top edge in its scroll view. */
  onLayoutY?: (y: number) => void;
}) {
  const theme = useTheme();

  return (
    <View
      onLayout={onLayoutY === undefined ? undefined : (event) => onLayoutY(event.nativeEvent.layout.y)}
      style={{ gap: 10, paddingHorizontal: theme.space[4] }}
      testID={testID}
    >
      {label === undefined ? null : <PrayerGuideSectionLabel label={label} />}
      <V2ListGroup dividers="full" testID={`${testID}-group`}>
        {questions.map((id) => (
          <WorshipQuestionRow
            id={id}
            initiallyOpen={openQuestion === id}
            key={id}
            onLayoutY={openQuestion === id ? onOpenQuestionY : undefined}
            testID={`${testID}-${id}`}
          />
        ))}
      </V2ListGroup>
    </View>
  );
}
