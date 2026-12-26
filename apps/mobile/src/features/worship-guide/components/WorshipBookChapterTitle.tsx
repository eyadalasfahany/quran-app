import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { arabicTextDirection, UiText } from '@/shared/ui';

/**
 * A chapter's heading (ADR 0158): the lines before the last in gold caption («فصل»), then the last line as the title.
 * An empty heading (the booklet opens without one) draws the given fallback as its title.
 */
export function WorshipBookChapterTitle({
  lines,
  fallback,
  testID = 'worship-book-chapter-title',
}: {
  lines: readonly string[];
  /** Drawn as the title when `lines` is empty (the booklet's opening). */
  fallback: string;
  testID?: string;
}) {
  const theme = useTheme();
  const earlier = lines.slice(0, -1);
  const last = lines.at(-1) ?? fallback;

  return (
    <View style={{ gap: theme.space[1] }} testID={testID}>
      {earlier.map((line, index) => (
        <UiText key={index} style={arabicTextDirection} tone="goldInk" variant="caption" weight={600}>
          {line}
        </UiText>
      ))}
      <UiText accessibilityRole="header" style={[arabicTextDirection, { lineHeight: 30 }]} variant="headline" weight={600}>
        {last}
      </UiText>
    </View>
  );
}
