import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, UiText, V2IconTile, type IconName } from '@/shared/ui';

const CHEVRON: IconName = { ios: 'chevron.right', android: 'chevron_right' };

/**
 * A tappable card row on the الصلاة screen: the icon chip, a headline and a muted caption, and the chevron into the
 * linked screen or sheet. The title is the button's name and the subtitle its hint.
 */
export function SalahLinkRow({
  icon,
  title,
  subtitle,
  onPress,
  testID,
}: {
  icon: IconName;
  title: string;
  subtitle: string;
  onPress: () => void;
  testID: string;
}) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityHint={subtitle}
      accessibilityLabel={title}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        alignItems: 'center',
        backgroundColor: theme.colors.surfaceRaised,
        borderColor: theme.colors.cardStroke,
        borderRadius: theme.radius.hero,
        borderWidth: theme.stroke.hairline,
        flexDirection: 'row',
        gap: theme.space[4],
        opacity: pressed ? theme.opacity.pressed : 1,
        // Frame inset ~18; ADR 0057: tokenised spacing (space[4] = 16), not a magic number.
        paddingHorizontal: theme.space[4],
        paddingVertical: theme.space[4],
      })}
      testID={testID}
    >
      <V2IconTile icon={icon} />
      <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
        <UiText variant="headline">{title}</UiText>
        <UiText testID={`${testID}-subtitle`} tone="muted" variant="caption">
          {subtitle}
        </UiText>
      </View>
      <Icon color={theme.colors.inkMuted} mirrorInRtl name={CHEVRON} size={theme.size.iconMd} />
    </Pressable>
  );
}
