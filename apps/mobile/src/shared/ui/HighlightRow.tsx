import { View } from 'react-native';

import { useTheme } from '@/core/theme';

import { highlightColors, type HighlightColor } from './highlight';
import { HighlightSwatch } from './HighlightSwatch';
import { UiText } from './UiText';
import { useContrastColors } from './useContrastColors';

// Ayah actions frame (screens/): the swatch gap. The row takes the v2 row's padding (ADR 0116).
const SWATCH_GAP = 6;

export function HighlightRow({
  label,
  selected,
  onSelect,
  testID,
}: {
  label: string;
  selected: HighlightColor | null;
  onSelect: (color: HighlightColor) => void;
  testID?: string;
}) {
  const theme = useTheme();
  const colors = useContrastColors();

  return (
    <View
      style={{
        alignItems: 'center',
        backgroundColor: theme.colors.surfaceRaised,
        borderColor: colors.line,
        borderRadius: theme.radius.lg,
        borderWidth: theme.stroke.hairline,
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingHorizontal: theme.space[4],
        paddingVertical: theme.space[3],
      }}
      testID={testID}
    >
      <UiText variant="subhead" weight={500}>
        {label}
      </UiText>
      <View accessibilityLabel={label} style={{ flexDirection: 'row', gap: SWATCH_GAP }}>
        {highlightColors.map((color) => (
          <HighlightSwatch
            color={color}
            key={color}
            onPress={() => onSelect(color)}
            selected={selected === color}
            testID={testID ? `${testID}-${color}` : undefined}
          />
        ))}
      </View>
    </View>
  );
}
