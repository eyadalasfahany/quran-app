import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';

import { UiText } from './UiText';

// Amiri needs 1.5 of its size, so its marks are not cut.
export const HOME_TITLE = { fontSize: 26, lineHeight: 39 } as const;

/**
 * The Redesign v2 section header (ADR 0116): the title in Amiri bold 20 at the start, and an optional gold action
 * (15, at least 44 pt tall) at the end. The title is a header for VoiceOver and TalkBack.
 */
export function V2SectionHeader({
  title,
  actionLabel,
  onAction,
  size = 'md',
  testID,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  /** `lg`: Home's section titles, 26 pt (frame «HomeV3», ADR 0153). */
  size?: 'md' | 'lg';
  testID?: string;
}) {
  const theme = useTheme();

  return (
    <View
      style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[2], justifyContent: 'space-between' }}
      testID={testID}
    >
      <UiText accessibilityRole="header" style={{ flexShrink: 1, ...(size === 'lg' ? HOME_TITLE : null) }} variant="displaySm">
        {title}
      </UiText>
      {actionLabel && onAction ? (
        <Pressable
          accessibilityLabel={actionLabel}
          accessibilityRole="button"
          onPress={onAction}
          style={({ pressed }) => [
            { justifyContent: 'center', minHeight: theme.size.touchTarget, paddingHorizontal: theme.space[1] },
            pressed ? { opacity: theme.opacity.pressed } : null,
          ]}
        >
          <UiText style={{ color: theme.colors.gold }} variant="subhead" weight={600}>
            {actionLabel}
          </UiText>
        </Pressable>
      ) : null}
    </View>
  );
}
