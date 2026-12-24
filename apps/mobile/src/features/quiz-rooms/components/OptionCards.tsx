import { Pressable, View } from 'react-native';

import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';
import { spokenComma } from '@/shared/ui/v2-tone';

export type OptionCardItem<K extends string> = {
  key: K;
  title: string;
  /** The one-line description under the title. */
  line: string;
};

/**
 * Two (or more) radio cards for a choice with a sentence each: who can join, single or teams, the mode (frame
 * QuizRoomCreate). The cards share the row and stand at one height. Each is a white card with a 1.5 pt border, a brand
 * border when chosen, an Amiri title and a muted line. There is no check circle: the chosen card is the border. The choice
 * is still spoken: `checked` in the accessibility state.
 */
export function OptionCards<K extends string>({
  items,
  value,
  onChange,
  label,
  testID = 'option-cards',
}: {
  items: readonly OptionCardItem<K>[];
  value: K;
  onChange: (key: K) => void;
  /** The group's name for a screen reader. */
  label: string;
  testID?: string;
}) {
  const { colors, radius, opacity } = useTheme();
  const comma = spokenComma(useLocale());
  return (
    <View accessibilityLabel={label} accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 10 }} testID={testID}>
      {items.map((item) => {
        const selected = value === item.key;
        return (
          <Pressable
            accessibilityLabel={`${item.title}${comma}${item.line}`}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            key={item.key}
            onPress={() => onChange(item.key)}
            style={({ pressed }) => ({
              backgroundColor: colors.surfaceRaised,
              borderColor: selected ? colors.brand : colors.cardStroke,
              borderRadius: radius.lg,
              borderWidth: 1.5,
              flex: 1,
              gap: 6,
              minHeight: 96,
              minWidth: 0,
              opacity: pressed ? opacity.pressed : 1,
              paddingHorizontal: 16,
              paddingVertical: 14,
            })}
            testID={`${testID}-${item.key}`}
          >
            <UiText accessibilityElementsHidden importantForAccessibility="no" style={{ color: colors.ink, fontSize: 22 }} variant="displaySm">
              {item.title}
            </UiText>
            <UiText accessibilityElementsHidden importantForAccessibility="no" style={{ color: colors.inkMuted, fontSize: 14 }} variant="caption">
              {item.line}
            </UiText>
          </Pressable>
        );
      })}
    </View>
  );
}
