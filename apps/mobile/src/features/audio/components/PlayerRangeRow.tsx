import { Pressable, View } from 'react-native';

import { useLocale } from '@/core/i18n/useLocale';
import { useTheme } from '@/core/theme';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { UiText } from '@/shared/ui/UiText';
import { spokenComma } from '@/shared/ui/v2-tone';

import { usePlayerPalette } from '../hooks/usePlayerPalette';

const CHEVRON: IconName = { ios: 'chevron.right', android: 'chevron_right' };

// The «نطاق الآيات» row of the «•••» sheet: the title, the range shown beside a chevron. Disabled (no recited ayah)
// it does not open the range picker.
export function PlayerRangeRow({
  title,
  value,
  disabled,
  onPress,
  testID,
}: {
  title: string;
  value: string;
  disabled: boolean;
  onPress: () => void;
  testID?: string;
}) {
  const theme = useTheme();
  const palette = usePlayerPalette();
  const locale = useLocale();

  return (
    <Pressable
      accessibilityLabel={`${title}${spokenComma(locale)}${value}`}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        alignItems: 'center',
        flexDirection: 'row',
        gap: theme.space[3],
        minHeight: theme.size.touchTarget,
        opacity: disabled ? theme.opacity.disabled : 1,
        paddingHorizontal: theme.space[4],
        paddingVertical: theme.space[3],
        backgroundColor: pressed && !disabled ? palette.glassFill : 'transparent',
      })}
      testID={testID}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <UiText variant="subhead" weight={500}>
          {title}
        </UiText>
        <UiText style={{ color: palette.muted }} variant="caption">
          {value}
        </UiText>
      </View>
      <Icon color={palette.muted} mirrorInRtl name={CHEVRON} size={16} />
    </Pressable>
  );
}
