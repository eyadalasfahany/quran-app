import { Pressable } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

/**
 * One segment of the target bar (screens/, #Sibha, SibhaV2): an equal share of the bar, 46 pt tall, with the target in
 * 15 pt. The selected segment has the glass selected fill and a hairline edge, in ink and semibold; the others are clear,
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
  const light = theme.name !== 'dark';

  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        alignItems: 'center',
        // Figma: a raised white pill in light, a lighter glass pill in dark.
        backgroundColor: selected ? (light ? theme.colors.surfaceRaised : theme.colors.glassSelected) : pressed ? theme.colors.glassSelected : 'transparent',
        borderColor: selected && !light ? theme.colors.glassStroke : 'transparent',
        boxShadow: selected && light ? theme.shadows.card : undefined,
        borderRadius: 23,
        borderWidth: 1,
        flex: 1,
        height: 46,
        justifyContent: 'center',
      })}
      testID={testID}
    >
      <UiText style={{ fontSize: 15 }} tone={selected ? 'ink' : 'muted'} variant="subhead" weight={selected ? 600 : 500}>
        {label}
      </UiText>
    </Pressable>
  );
}
