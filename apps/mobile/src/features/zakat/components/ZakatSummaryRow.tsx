import { View } from 'react-native';

import { UiText } from '@/shared/ui';

/** One label and value line of a zakat summary; `strong` sets the line in semibold (the zakatable amount). */
export function ZakatSummaryRow({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
      <UiText variant="body" weight={strong ? 600 : 400}>
        {label}
      </UiText>
      <UiText variant="body" weight={strong ? 600 : 500}>
        {value}
      </UiText>
    </View>
  );
}
