// One book or fatwa author in the source sheet: a checkbox row (frame FiqhSourceFilter). The name is shown as it is.
import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, type IconName, UiText, useContrastColors } from '@/shared/ui';

const CHECK: IconName = { ios: 'checkmark', android: 'check' };

export function FiqhSourceOptionRow({
  label,
  checked,
  disabled = false,
  onToggle,
  testID,
}: {
  label: string;
  checked: boolean;
  /** A book or author under a madhhab that is off: it cannot be chosen until the madhhab is on. */
  disabled?: boolean;
  onToggle: () => void;
  testID?: string;
}) {
  const theme = useTheme();
  const colors = useContrastColors();

  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPress={onToggle}
      style={({ pressed }) => ({
        alignItems: 'center',
        flexDirection: 'row',
        gap: theme.space[3],
        minHeight: theme.size.touchTarget,
        opacity: disabled ? theme.opacity.disabled : pressed ? theme.opacity.pressed : 1,
        paddingHorizontal: theme.space[2],
      })}
      testID={testID}
    >
      <View
        style={{
          alignItems: 'center',
          backgroundColor: checked ? theme.colors.brand : theme.colors.surfaceRaised,
          borderColor: checked ? theme.colors.brand : colors.cardStroke,
          borderRadius: theme.radius.sm,
          borderWidth: theme.stroke.hairline,
          height: theme.size.iconMd,
          justifyContent: 'center',
          width: theme.size.iconMd,
        }}
      >
        {checked ? <Icon color={theme.colors.onBrand} name={CHECK} size={theme.size.iconSm} /> : null}
      </View>
      <UiText style={{ flex: 1, lineHeight: 22 }} variant="subhead" weight={400}>
        {label}
      </UiText>
    </Pressable>
  );
}
