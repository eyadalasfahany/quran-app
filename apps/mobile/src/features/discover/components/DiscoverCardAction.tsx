import { Pressable } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

/**
 * A text action on the Home card (ADR 0116): «إخفاء» in muted ink, «عرض الكل» in gold. A 44 pt target, no fill.
 */
export function DiscoverCardAction({
  label,
  accessibilityLabel,
  onPress,
  tone,
  testID,
}: {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  tone: 'muted' | 'gold';
  testID?: string;
}) {
  const theme = useTheme();
  const color = tone === 'gold' ? theme.colors.gold : theme.colors.inkMuted;

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: theme.size.touchTarget,
        opacity: pressed ? theme.opacity.pressed : 1,
        paddingHorizontal: theme.space[2],
      })}
      testID={testID}
    >
      <UiText style={{ color }} variant="subhead" weight={600}>
        {label}
      </UiText>
    </Pressable>
  );
}
