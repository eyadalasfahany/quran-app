import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';
import { V2Card } from '@/shared/ui/V2Card';

/**
 * «انتظر السؤال التالي» (frame QuizRoomFastest): shown in the fastest mode after a wrong answer, in place of who has answered.
 * The reader is out of this question; the ring keeps running for the others.
 */
export function LockedQuestionNote({
  title,
  line,
  testID = 'locked-question-note',
}: {
  title: string;
  line: string;
  testID?: string;
}) {
  const { colors } = useTheme();
  return (
    <V2Card style={{ gap: 10 }} testID={testID}>
      <UiText accessibilityRole="header" style={{ fontSize: 20 }} variant="displaySm">
        {title}
      </UiText>
      <UiText style={{ color: colors.inkMuted, fontSize: 14 }} variant="caption">
        {line}
      </UiText>
    </V2Card>
  );
}
