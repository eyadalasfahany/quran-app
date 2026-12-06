// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText, useContrastColors } from '@/shared/ui';

/** Dev-only lines (counts, elapsed time, API requests). Never shown in a production build: the preview is dev-only (ADR 0106). */
export function FiqhDevNote({ lines, testID = 'fiqh-dev-note' }: { lines: string[]; testID?: string }) {
  const theme = useTheme();
  const colors = useContrastColors();
  if (lines.length === 0) {
    return null;
  }

  return (
    <View
      accessibilityRole="text"
      style={{ borderColor: colors.line, borderRadius: theme.radius.md, borderStyle: 'dashed', borderWidth: theme.stroke.hairline, gap: theme.space[1], padding: theme.space[2] }}
      testID={testID}
    >
      {lines.map((line) => (
        <UiText key={line} tone="muted" variant="caption">
          {line}
        </UiText>
      ))}
    </View>
  );
}
