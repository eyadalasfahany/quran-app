import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';

import { usePlayerPalette } from '../hooks/usePlayerPalette';
import { PlayerChipRow, type PlayerChip } from './PlayerChipRow';

// One group of the «•••» sheet: its title and current value on a line, then the chips for it.
export function PlayerChipGroup<T extends number | string>({
  title,
  value,
  chips,
  selected,
  onSelect,
  disabled = false,
  testID,
}: {
  title: string;
  value: string;
  chips: PlayerChip<T>[];
  selected: T | null;
  onSelect: (value: T) => void;
  disabled?: boolean;
  testID?: string;
}) {
  const theme = useTheme();
  const palette = usePlayerPalette();

  return (
    <View style={{ gap: theme.space[3], paddingHorizontal: theme.space[4], paddingVertical: theme.space[3] }} testID={testID}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <UiText variant="subhead" weight={500}>
          {title}
        </UiText>
        <UiText style={{ color: palette.accent }} variant="label" weight={600}>
          {value}
        </UiText>
      </View>
      <PlayerChipRow chips={chips} disabled={disabled} onSelect={onSelect} selected={selected} testID={testID ? `${testID}-chips` : undefined} />
    </View>
  );
}
