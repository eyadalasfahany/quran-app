import { Pressable, View } from 'react-native';

import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { Icon, type IconName, UiText, v2ToneColors } from '@/shared/ui';
import { spokenComma } from '@/shared/ui/v2-tone';

/** One khatma in the mark chooser (KhatmaMarkSheet, screens/ KhatmaMarkSheet): a type icon, the name and the position. */
export function KhatmaMarkRow({
  icon,
  onPress,
  subtitle,
  testID,
  title,
}: {
  icon: IconName;
  onPress: () => void;
  subtitle: string;
  testID?: string;
  title: string;
}) {
  const theme = useTheme();
  const locale = useLocale();
  const { colors } = theme;
  const { tile, ink } = v2ToneColors(colors, 'green');

  return (
    <Pressable
      accessibilityLabel={`${title}${spokenComma(locale)}${subtitle}`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        {
          alignItems: 'center',
          flexDirection: 'row',
          gap: theme.space[3],
          minHeight: 56,
          paddingHorizontal: theme.space[4],
          paddingVertical: 10,
        },
        pressed ? { backgroundColor: colors.fillSecondary } : null,
      ]}
      testID={testID}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ alignItems: 'center', backgroundColor: tile, borderRadius: 12, height: 40, justifyContent: 'center', width: 40 }}
      >
        <Icon color={ink} name={icon} size={20} />
      </View>
      <View style={{ flex: 1, gap: 3, minWidth: 0 }}>
        <UiText variant="subhead" weight={600}>
          {title}
        </UiText>
        <UiText tone="muted" variant="caption">
          {subtitle}
        </UiText>
      </View>
    </Pressable>
  );
}
