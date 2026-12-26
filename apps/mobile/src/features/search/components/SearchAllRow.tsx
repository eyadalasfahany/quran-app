import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, type IconName, UiText } from '@/shared/ui';

const CHEVRON: IconName = { ios: 'chevron.right', android: 'chevron_right' };

/**
 * One row of «الكل» and of the guides list (ADR 0159 §6): an optional muted caption, the text with its match, and a chevron that
 * mirrors in Arabic. At least 56 pt tall, so the whole row is the target.
 */
export function SearchAllRow({
  caption,
  children,
  onPress,
  accessibilityLabel,
  testID,
}: {
  caption?: string;
  children: ReactNode;
  onPress: () => void;
  accessibilityLabel: string;
  testID?: string;
}) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        {
          alignItems: 'center',
          flexDirection: 'row',
          gap: theme.space[3],
          minHeight: 56,
          paddingHorizontal: theme.space[4],
          paddingVertical: theme.space[3],
        },
        pressed ? { backgroundColor: theme.colors.fillSecondary } : null,
      ]}
      testID={testID}
    >
      <View style={{ flex: 1, gap: 2 }}>
        {caption === undefined || caption.length === 0 ? null : (
          <UiText testID={testID === undefined ? undefined : `${testID}-caption`} numberOfLines={1} tone="muted" variant="caption">
            {caption}
          </UiText>
        )}
        {children}
      </View>
      <Icon color={theme.colors.inkMuted} mirrorInRtl name={CHEVRON} size={16} />
    </Pressable>
  );
}
