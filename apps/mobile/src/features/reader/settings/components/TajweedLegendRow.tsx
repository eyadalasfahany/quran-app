import type { TajweedColorName } from '@quran/design-tokens';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

// The dot's diameter (frame TajweedLegend: 16 px circle with a hairline ring).
const DOT_SIZE = 16;

/**
 * One rule in the tajweed colour legend (ADR 0121): a colour dot, the rule's name and what it covers. The dot is
 * decorative; the row is read as its title and subtitle together.
 */
export function TajweedLegendRow({
  colour,
  title,
  subtitle,
  testID,
}: {
  colour: TajweedColorName;
  title: string;
  subtitle: string;
  testID?: string;
}) {
  const theme = useTheme();

  return (
    <View
      accessible
      accessibilityLabel={`${title}, ${subtitle}`}
      style={{
        alignItems: 'center',
        borderBottomColor: theme.colors.line,
        borderBottomWidth: theme.stroke.hairline,
        flexDirection: 'row',
        gap: theme.space[3],
        minHeight: 52,
        paddingVertical: theme.space[1],
      }}
      testID={testID}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          backgroundColor: theme.tajweed[colour],
          borderColor: theme.colors.line,
          borderRadius: DOT_SIZE / 2,
          borderWidth: theme.stroke.hairline,
          height: DOT_SIZE,
          width: DOT_SIZE,
        }}
        testID={testID ? `${testID}-dot` : undefined}
      />
      <View style={{ flex: 1 }}>
        <UiText variant="body" weight={600}>
          {title}
        </UiText>
        <UiText tone="muted" variant="caption">
          {subtitle}
        </UiText>
      </View>
    </View>
  );
}
