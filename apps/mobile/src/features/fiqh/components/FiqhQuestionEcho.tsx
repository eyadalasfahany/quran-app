// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { arabicTextDirection, UiText, useContrastColors } from '@/shared/ui';

/** The question as sent, shown read-only while it runs or after it failed (frames FiqhProgress, FiqhError). */
export function FiqhQuestionEcho({ label, question, testID = 'fiqh-question-echo' }: { label: string; question: string; testID?: string }) {
  const theme = useTheme();
  const colors = useContrastColors();

  return (
    <View
      accessibilityLabel={`${label}: ${question}`}
      accessibilityRole="text"
      style={{
        backgroundColor: theme.colors.surfaceRaised,
        borderColor: colors.line,
        borderRadius: theme.radius.lg,
        borderWidth: theme.stroke.hairline,
        gap: theme.space[1],
        padding: theme.space[4],
      }}
      testID={testID}
    >
      <UiText tone="muted" variant="caption" weight={600}>
        {label}
      </UiText>
      <UiText style={[arabicTextDirection, { lineHeight: 26 }]} variant="body">
        {question}
      </UiText>
    </View>
  );
}
