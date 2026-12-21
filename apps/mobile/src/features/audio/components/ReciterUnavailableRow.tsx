import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText, useContrastColors } from '@/shared/ui';

import { ReciterTile } from './ReciterTile';

// A reciter installed with no audio files (screens/, #RecitersByRiwayah «غير متوفر حاليًا»). Nothing to play,
// so the row has no button; it is disabled and says why in its one muted line.
export function ReciterUnavailableRow({
  name,
  letter,
  label,
  testID,
}: {
  name: string;
  letter: string;
  label: string;
  testID?: string;
}) {
  const theme = useTheme();
  const colors = useContrastColors();

  return (
    <View
      accessibilityLabel={`${name}، ${label}`}
      accessibilityState={{ disabled: true }}
      accessible
      style={{
        alignItems: 'center',
        borderBottomColor: colors.line,
        borderBottomWidth: theme.stroke.hairline,
        flexDirection: 'row',
        gap: theme.space[3],
        minHeight: 66,
      }}
      testID={testID}
    >
      <ReciterTile letter={letter} muted selected={false} testID={testID ? `${testID}-tile` : undefined} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <UiText tone="muted" variant="headline">
          {name}
        </UiText>
        <UiText tone="muted" variant="label" weight={400}>
          {label}
        </UiText>
      </View>
    </View>
  );
}
