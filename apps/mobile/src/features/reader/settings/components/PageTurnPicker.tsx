import { View } from 'react-native';

import { useTheme } from '@/core/theme';

import type { MushafPageTurn } from '../../settings-model';
import { PageTurnPreviewCard } from './PageTurnPreviewCard';

/** Tapping a card applies it at once (developer, 11 Dec 2026): no Apply button. */
export function PageTurnPicker({
  value,
  onChange,
  testID = 'reader-page-turn-picker',
}: {
  value: MushafPageTurn;
  onChange: (next: MushafPageTurn) => void;
  testID?: string;
}) {
  const theme = useTheme();

  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: theme.space[2] }} testID={testID}>
      <PageTurnPreviewCard
        kind="vertical"
        onPress={() => onChange('vertical')}
        selected={value === 'vertical'}
        testID={`${testID}-vertical`}
      />
      <PageTurnPreviewCard
        kind="horizontal"
        onPress={() => onChange('horizontal')}
        selected={value === 'horizontal'}
        testID={`${testID}-horizontal`}
      />
    </View>
  );
}
