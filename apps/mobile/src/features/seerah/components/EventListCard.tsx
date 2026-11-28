import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { useContrastColors } from '@/shared/ui';

import { EventListRow } from './EventListRow';

/** `subtitle` is left out when there is nothing known to show. */
export type EventListItem = { id: string; title: string; subtitle?: string };

/** A rounded card holding event rows with hairlines between them (frames SeerahList, SeerahClusterSheet). */
export function EventListCard({
  rows,
  onRowPress,
  testID,
}: {
  rows: readonly EventListItem[];
  onRowPress: (id: string) => void;
  testID?: string;
}) {
  const theme = useTheme();
  const colors = useContrastColors();

  return (
    <View
      style={{
        backgroundColor: theme.colors.surfaceRaised,
        borderColor: colors.line,
        borderRadius: theme.radius.lg,
        borderStyle: 'solid',
        borderWidth: theme.stroke.hairline,
        overflow: 'hidden',
      }}
      testID={testID}
    >
      {rows.map((row, index) => (
        <EventListRow
          key={row.id}
          onPress={() => onRowPress(row.id)}
          separator={index < rows.length - 1}
          subtitle={row.subtitle}
          testID={testID ? `${testID}-${row.id}` : undefined}
          title={row.title}
        />
      ))}
    </View>
  );
}
