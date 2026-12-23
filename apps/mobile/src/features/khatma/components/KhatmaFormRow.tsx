import { Pressable } from 'react-native';

import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { Icon, type IconName, spokenComma, UiText, useContrastColors } from '@/shared/ui';

const CHEVRON: IconName = { ios: 'chevron.right', android: 'chevron_right' };

/**
 * One row of a khatma form group (screens/, #KhatmaForm): the label on the start edge, its value in muted ink and a
 * chevron. Disabled, it dims and does not respond (the range and start date after the first log).
 */
export function KhatmaFormRow({
  label,
  value,
  onPress,
  disabled = false,
  testID,
}: {
  label: string;
  value: string;
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
}) {
  const locale = useLocale();
  const theme = useTheme();
  const colors = useContrastColors();

  return (
    <Pressable
      accessibilityLabel={`${label}${spokenComma(locale)}${value}`}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        {
          alignItems: 'center',
          flexDirection: 'row',
          gap: theme.space[3],
          minHeight: 52,
          opacity: disabled ? 0.5 : 1,
          paddingHorizontal: theme.space[4],
          paddingVertical: theme.space[2],
        },
        pressed && !disabled ? { backgroundColor: colors.fillSecondary } : null,
      ]}
      testID={testID}
    >
      <UiText style={{ flex: 1 }} variant="body">
        {label}
      </UiText>
      <UiText tone="muted" variant="subhead">
        {value}
      </UiText>
      <Icon color={colors.inkMuted} mirrorInRtl name={CHEVRON} size={16} />
    </Pressable>
  );
}
