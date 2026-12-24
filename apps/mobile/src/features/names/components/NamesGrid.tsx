import { useTheme } from '@/core/theme';
import { ArchTileGrid } from '@/shared/ui';

import type { NameSummary } from '../data/model';
import { NameCard } from './NameCard';

/** The 99 Names cards, two to a row (frame «AsmaaListV2»), on the shared grid. */
export function NamesGrid({
  items,
  onOpen,
  onFavouritePress,
  testID = 'names-grid',
}: {
  items: NameSummary[];
  onOpen: (slug: string) => void;
  onFavouritePress: (slug: string) => void;
  testID?: string;
}) {
  const theme = useTheme();

  return (
    <ArchTileGrid
      columns={2}
      gap={theme.space[3]}
      items={items}
      keyOf={(item) => item.nameSlug}
      mode="grid"
      renderItem={(item) => (
        <NameCard
          item={item}
          onFavouritePress={() => onFavouritePress(item.nameSlug)}
          onPress={() => onOpen(item.nameSlug)}
          testID={`${testID}-item-${item.position}`}
        />
      )}
      testID={testID}
    />
  );
}
