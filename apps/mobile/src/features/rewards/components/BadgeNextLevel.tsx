import { View } from 'react-native';

import { UiText } from '@/shared/ui/UiText';
import { V2ListGroup } from '@/shared/ui/V2ListGroup';
import { V2ProgressBar } from '@/shared/ui/V2ProgressBar';

/** The next level of the same series, as the frame's one-row list: the line with the progress at the end, and the bar. */
export function BadgeNextLevel({
  line,
  progressLabel,
  fraction,
  testID,
}: {
  /** The full line, for example «المستوى التالي: جزءان في يوم». */
  line: string;
  progressLabel: string;
  fraction: number;
  testID?: string;
}) {
  return (
    <V2ListGroup testID={testID}>
      <View style={{ gap: 8, paddingHorizontal: 16, paddingVertical: 12 }}>
        <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'space-between' }}>
          <UiText style={{ flexShrink: 1 }} variant="caption" weight={600}>
            {line}
          </UiText>
          <UiText tone="muted" variant="caption">
            {progressLabel}
          </UiText>
        </View>
        <V2ProgressBar progress={fraction} testID="next-level-bar" />
      </View>
    </V2ListGroup>
  );
}
