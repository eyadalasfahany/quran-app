import { Pressable } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

/**
 * «التالي» on the tour tip (ADR 0116): a heroAccent pill with dark green text, 44 pt tall. The text takes heroDayTop, which
 * is dark in both themes, because the dark theme's ink is light and would sit on the gold with no contrast.
 */
export function DiscoverTipNextButton({ label, onPress, testID }: { label: string; onPress: () => void; testID?: string }) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        alignItems: 'center',
        backgroundColor: theme.colors.heroAccent,
        borderRadius: theme.radius.pill,
        justifyContent: 'center',
        minHeight: theme.size.touchTarget,
        opacity: pressed ? theme.opacity.pressed : 1,
        paddingHorizontal: theme.space[5],
      })}
      testID={testID}
    >
      <UiText style={{ color: theme.colors.heroDayTop }} variant="subhead" weight={600}>
        {label}
      </UiText>
    </Pressable>
  );
}
