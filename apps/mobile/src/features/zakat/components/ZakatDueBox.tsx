import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

/** The highlighted total of a zakat summary: a muted label, the amount in brand and an optional note under it. */
export function ZakatDueBox({
  label,
  value,
  note,
  testID,
}: {
  label: string;
  value: string;
  note?: string;
  testID?: string;
}) {
  const theme = useTheme();

  return (
    <View style={{ backgroundColor: theme.colors.fillSecondary, borderRadius: 16, gap: 2, padding: 12 }} testID={testID}>
      <UiText tone="muted" variant="caption">
        {label}
      </UiText>
      <UiText tone="brand" variant="displaySm" weight={700}>
        {value}
      </UiText>
      {note ? (
        <UiText tone="muted" variant="caption">
          {note}
        </UiText>
      ) : null}
    </View>
  );
}
