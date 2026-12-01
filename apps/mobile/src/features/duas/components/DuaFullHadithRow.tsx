import { Pressable } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, UiText, useContrastColors } from '@/shared/ui';

const CHEVRON = { ios: 'chevron.right', android: 'chevron_right' } as const;

/** The full-width link to the whole hadith (screens/, #DuaSourcedDetail, #DuaExcerptDetail). The chevron mirrors in English. */
export function DuaFullHadithRow({
  label,
  onPress,
  testID = 'dua-full-hadith-row',
}: {
  label: string;
  onPress: () => void;
  testID?: string;
}) {
  const theme = useTheme();
  const colors = useContrastColors();

  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="link"
      onPress={onPress}
      style={({ pressed }) => ({
        alignItems: 'center',
        backgroundColor: pressed ? theme.colors.fillSecondary : colors.surfaceRaised,
        borderColor: colors.line,
        borderRadius: 14,
        borderWidth: theme.stroke.hairline,
        flexDirection: 'row',
        gap: 12,
        justifyContent: 'space-between',
        minHeight: theme.size.touchTarget,
        paddingHorizontal: 16,
      })}
      testID={testID}
    >
      <UiText variant="headline">{label}</UiText>
      <Icon color={colors.ink} mirrorInRtl name={CHEVRON} size={20} />
    </Pressable>
  );
}
