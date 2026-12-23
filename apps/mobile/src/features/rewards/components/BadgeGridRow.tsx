import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useLocale } from '@/core/i18n';
import { CardRow } from '@/shared/ui/CardRow';
import { spokenComma } from '@/shared/ui/v2-tone';

import { badgeStatusLabel, badgeTitle } from '../badge-copy';
import type { RowPosition } from '../grid-rows';
import type { BadgeView } from '../state/contract';

import { BadgeGridCell } from './BadgeGridCell';

/**
 * One row of a group's grid. The rows of a group form one card with no gap between them: the first row draws the top
 * edge and corners, the last row the bottom, the rows between draw the sides only. A short last row keeps its empty
 * slots, so the cells keep their width.
 */
export function BadgeGridRow({
  cells,
  columns,
  position,
  onOpen,
}: {
  cells: readonly BadgeView[];
  columns: number;
  position: RowPosition;
  onOpen: (id: string) => void;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const comma = spokenComma(locale);
  const empty = Math.max(0, columns - cells.length);
  const top = position === 'first' || position === 'only';
  const bottom = position === 'last' || position === 'only';

  return (
    <CardRow
      position={position}
      style={{ flexDirection: 'row', paddingBottom: bottom ? 4 : 0, paddingHorizontal: 6, paddingTop: top ? 4 : 0 }}
      testID="badge-grid-row"
    >
      {cells.map((view) => (
        <BadgeGridCell
          key={view.def.id}
          comma={comma}
          onPress={onOpen}
          statusLabel={badgeStatusLabel(t, view.state)}
          tierLabel={t(`rewards.tier.${view.def.tier}`)}
          title={badgeTitle(t, locale, view.def)}
          view={view}
        />
      ))}
      {Array.from({ length: empty }, (_, index) => (
        <View key={`empty-${index}`} style={{ flex: 1 }} />
      ))}
    </CardRow>
  );
}
