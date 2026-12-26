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
}: {
  questions: readonly QuestionId[];
  label?: string;
  testID?: string;
}) {
  const theme = useTheme();

  return (
    <View style={{ gap: 10, paddingHorizontal: theme.space[4] }} testID={testID}>
      {label === undefined ? null : <PrayerGuideSectionLabel label={label} />}
      <V2ListGroup dividers="full" testID={`${testID}-group`}>
        {questions.map((id) => (
          <WorshipQuestionRow id={id} key={id} testID={`${testID}-${id}`} />
        ))}
      </V2ListGroup>
    </View>
  );
}
