import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

/** The offer's rounded card of label and value rows (frame MushafOffer): 52 pt rows with a hairline between them. */
export function MushafOfferInfoCard({
  rows,
  testID,
}: {
  rows: readonly { label: string; value: string }[];
  testID?: string;
}) {
  const theme = useTheme();
  return (
    <View
      style={{
        backgroundColor: theme.colors.surfacePage,
        borderColor: theme.colors.line,
        borderRadius: theme.radius.lg,
        borderWidth: 1,
        overflow: 'hidden',
      }}
      testID={testID}
    >
      {rows.map((row, index) => (
        <View
          accessible
          accessibilityLabel={`${row.label}: ${row.value}`}
          key={row.label}
          style={{
            alignItems: 'center',
            borderBottomColor: theme.colors.line,
            borderBottomWidth: index === rows.length - 1 ? 0 : 1,
            flexDirection: 'row',
            justifyContent: 'space-between',
            // 52 pt: a touch target plus 8 (the frame row height).
            minHeight: theme.size.touchTarget + theme.space[2],
            paddingHorizontal: theme.space[3],
          }}
        >
          <UiText tone="muted" variant="caption">
            {row.label}
          </UiText>
          <UiText variant="subhead" weight={600}>
            {row.value}
          </UiText>
        </View>
      ))}
    </View>
  );
}
