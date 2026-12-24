import { Pressable, View } from 'react-native';

import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { Icon } from '@/shared/ui/Icon';
import { UiText } from '@/shared/ui/UiText';
import { spokenComma } from '@/shared/ui/v2-tone';

const CHEVRON = { ios: 'chevron.right', android: 'chevron_right' } as const;

/** A quiet row inside a card, under a hairline, that opens something (the last two rows of frame QuizHomeRooms' card). */
export function CardLink({ title, subtitle, onPress, testID }: { title: string; subtitle: string; onPress: () => void; testID?: string }) {
  const { colors, opacity, stroke } = useTheme();
  const comma = spokenComma(useLocale());
  return (
    <Pressable
      accessibilityLabel={`${title}${comma}${subtitle}`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        alignItems: 'center',
        borderTopColor: colors.cardStroke,
        borderTopWidth: stroke.hairline,
        flexDirection: 'row',
        gap: 10,
        minHeight: 56,
        opacity: pressed ? opacity.pressed : 1,
        paddingVertical: 8,
      })}
      testID={testID}
    >
      <View style={{ flex: 1, minWidth: 0 }}>
        <UiText style={{ fontSize: 15 }} variant="subhead" weight={500}>
          {title}
        </UiText>
        <UiText style={{ color: colors.inkMuted, fontSize: 12 }} variant="caption">
          {subtitle}
        </UiText>
      </View>
      <Icon color={colors.inkMuted} mirrorInRtl name={CHEVRON} size={16} />
    </Pressable>
  );
}
