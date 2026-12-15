import { V2Card } from '@/shared/ui';

import { EventListRow } from './EventListRow';

export type EventListItem = { id: string; title: string; subtitle?: string };

/**
 * A rounded card holding event rows with hairlines between them (frames SeerahList, SeerahClusterSheet). It is a v2 card
 * with no padding of its own: each row keeps its inset, and the rows' hairlines run edge to edge.
 */
export function EventListCard({
  rows,
  onRowPress,
  testID,
}: {
  rows: readonly EventListItem[];
  onRowPress: (id: string) => void;
  testID?: string;
}) {
  return (
    <V2Card style={{ paddingHorizontal: 0, paddingVertical: 0 }} testID={testID}>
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
    </V2Card>
  );
}
