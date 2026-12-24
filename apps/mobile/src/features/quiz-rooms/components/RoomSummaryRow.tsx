import { V2ListRow } from '@/shared/ui/V2ListRow';

/** A row that opens a room's details: «خيارات اللعب» with the game's one-line summary under it. */
export function RoomSummaryRow({
  title,
  summary,
  onPress,
  testID = 'room-summary-row',
}: {
  title: string;
  summary: string;
  onPress: () => void;
  testID?: string;
}) {
  return <V2ListRow chevron onPress={onPress} subtitle={summary} testID={testID} title={title} />;
}
