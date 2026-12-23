// A header chip of the ask screen (frame FiqhModePicker): a 44 pt pill with its label and a chevron (ADR 0114).
import { Pressable } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, type IconName, UiText, useContrastColors } from '@/shared/ui';

const CHEVRON: IconName = { ios: 'chevron.down', android: 'expand_more' };

export function FiqhHeaderChip({
  label,
  accessibilityLabel,
  onPress,
  testID,
}: {
  /** The text the chip shows. */
  label: string;
  /** What VoiceOver and TalkBack read: the chip names what it shows and that it opens a menu. */
  accessibilityLabel: string;
  onPress: () => void;
  testID?: string;
}) {
  const theme = useTheme();
  const colors = useContrastColors();

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        alignItems: 'center',
        backgroundColor: theme.colors.surfaceRaised,
        borderColor: colors.cardStroke,
        borderRadius: theme.radius.pill,
        borderWidth: theme.stroke.hairline,
        flexDirection: 'row',
        gap: 4,
        minHeight: theme.size.touchTarget,
        opacity: pressed ? theme.opacity.pressed : 1,
        paddingHorizontal: 14,
      })}
      testID={testID}
    >
      <UiText style={{ lineHeight: 20 }} variant="subhead" weight={600}>
        {label}
      </UiText>
      <Icon color={colors.ink} name={CHEVRON} size={14} />
    </Pressable>
  );
}
