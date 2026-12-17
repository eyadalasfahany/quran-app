import type { TajweedColorName } from '@quran/design-tokens';
import { Platform, Switch, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

import { switchThumbColor } from '@/shared/ui/ToggleRow';

// The dot's diameter (frame TajweedLegend: 16 px circle with a hairline ring).
const DOT_SIZE = 16;

/**
 * One rule in the tajweed colour legend (ADR 0121): a colour dot, the rule's name and what it covers, and a switch that
 * turns the colour on or off in Reading, Focus and the Mushaf. The dot is decorative; the text is one label (title and
 * subtitle), and the switch is its own element.
 */
export function TajweedLegendRow({
  colour,
  title,
  subtitle,
  shown,
  onShownChange,
  testID,
}: {
  colour: TajweedColorName;
  title: string;
  subtitle: string;
  shown: boolean;
  onShownChange: (shown: boolean) => void;
  testID?: string;
}) {
  const theme = useTheme();

  return (
    <View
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
      <View accessible accessibilityLabel={`${title}, ${subtitle}`} style={{ flex: 1 }} testID={testID ? `${testID}-text` : undefined}>
        <UiText variant="body" weight={600}>
          {title}
        </UiText>
        <UiText tone="muted" variant="caption">
          {subtitle}
        </UiText>
      </View>
      <Switch
        accessibilityLabel={title}
        accessibilityRole="switch"
        accessibilityState={{ checked: shown }}
        ios_backgroundColor={theme.colors.fillSecondary}
        onValueChange={onShownChange}
        testID={testID ? `${testID}-switch` : undefined}
        thumbColor={switchThumbColor(Platform.OS, shown, theme.colors)}
        trackColor={{ false: theme.colors.fillSecondary, true: theme.colors.brand }}
        value={shown}
      />
    </View>
  );
}
