import { Pressable } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

/**
 * One segment of the target bar (screens/, #Sibha, SibhaV2): an equal share of the bar, 46 pt tall, with the target in
 * 15 pt. The selected segment has the soft green tile fill, in green tile ink and semibold; the others are clear,
 * muted and medium.
 */
export function SibhaTargetChip({
  label,
  selected,
  onPress,
  testID,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  testID?: string;
}) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        alignItems: 'center',
        // The selected segment takes the soft green tile pair (Home tiles), so it stands out from the cream track in every theme.
        backgroundColor: selected ? theme.colors.tileGreen : pressed ? theme.colors.glassSelected : 'transparent',
        borderColor: 'transparent',
        borderRadius: 23,
        borderWidth: 1,
        flex: 1,
        height: 46,
        justifyContent: 'center',
      })}
      testID={testID}
    >
      <UiText style={{ fontSize: 15, ...(selected ? { color: theme.colors.tileGreenInk } : null) }} tone={selected ? 'ink' : 'muted'} variant="subhead" weight={selected ? 600 : 500}>
        {label}
      </UiText>
    </Pressable>
  );
}
