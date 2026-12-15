import { V2Card } from '@/shared/ui';

import { MoonTimeRow } from './MoonTimeRow';

/**
 * The times card (#MoonSighting; v2 card): label and value rows separated by hairlines. The frame has no card title.
 * The card keeps the rows' own vertical rhythm, so its padding is only the sides.
 */
export function MoonTimesCard({
  rows,
  testID = 'moon-times-card',
}: {
  rows: { key: string; label: string; value: string }[];
  testID?: string;
}) {
  return (
    <V2Card style={{ paddingVertical: 0 }} testID={testID}>
      {rows.map((row, index) => (
        <MoonTimeRow
          key={row.key}
          label={row.label}
          last={index === rows.length - 1}
          testID={`${testID}-${row.key}`}
          value={row.value}
        />
      ))}
    </V2Card>
  );
}
