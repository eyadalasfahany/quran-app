import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, type IconName, UiText, useContrastColors } from '@/shared/ui';

const CHECK: IconName = { ios: 'checkmark', android: 'check' };

export type RangeChoice = { id: number; label: string };

/**
 * The juz or surah list the range sheet opens for «من» and «إلى». The rows are mapped, not virtualised, because the
 * sheet already scrolls. A tap picks the row; the parent closes the list.
 */
export function KhatmaRangeChoiceList({
  items,
  selected,
  onPick,
  testID = 'khatma-range-choices',
}: {
  items: readonly RangeChoice[];
  selected: number;
  onPick: (id: number) => void;
  testID?: string;
}) {
  const theme = useTheme();
  const colors = useContrastColors();

  return (
    <View style={{ gap: 0 }} testID={testID}>
      {items.map((item) => {
        const isSelected = item.id === selected;
        return (
          <Pressable
            accessibilityLabel={item.label}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            key={item.id}
            onPress={() => onPick(item.id)}
            style={({ pressed }) => [
              {
                alignItems: 'center',
                flexDirection: 'row',
                gap: theme.space[3],
                minHeight: 44,
                paddingHorizontal: theme.space[4],
                paddingVertical: theme.space[2],
              },
              pressed ? { backgroundColor: colors.fillSecondary } : null,
            ]}
            testID={`${testID}-${item.id}`}
          >
            <UiText style={{ flex: 1 }} tone={isSelected ? 'brand' : 'ink'} variant="body" weight={isSelected ? 600 : 400}>
              {item.label}
            </UiText>
            {isSelected ? <Icon color={theme.colors.brand} name={CHECK} size={18} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}
