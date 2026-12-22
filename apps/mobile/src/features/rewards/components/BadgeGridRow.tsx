import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { spokenComma } from '@/shared/ui/v2-tone';

import { badgeStatusLabel, badgeTitle } from '../badge-copy';
import type { RowPosition } from '../grid-rows';
import type { BadgeView } from '../state/contract';

import { BadgeGridCell } from './BadgeGridCell';

/** The card's corner radius, as the frame's list (24). */
const CARD_RADIUS = 24;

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
  const { colors } = useTheme();
  const comma = spokenComma(locale);
  const empty = Math.max(0, columns - cells.length);
  const top = position === 'first' || position === 'only';
  const bottom = position === 'last' || position === 'only';

  return (
    <View
      style={{
        backgroundColor: colors.surfaceRaised,
        borderBottomLeftRadius: bottom ? CARD_RADIUS : 0,
        borderBottomRightRadius: bottom ? CARD_RADIUS : 0,
        borderBottomWidth: bottom ? 1 : 0,
        borderColor: colors.cardStroke,
        borderLeftWidth: 1,
        borderRightWidth: 1,
        borderTopLeftRadius: top ? CARD_RADIUS : 0,
        borderTopRightRadius: top ? CARD_RADIUS : 0,
        borderTopWidth: top ? 1 : 0,
        flexDirection: 'row',
        paddingBottom: bottom ? 4 : 0,
        paddingHorizontal: 6,
        paddingTop: top ? 4 : 0,
      }}
      testID="badge-grid-row"
    >
      {cells.map((view) => (
        <BadgeGridCell
          key={view.def.id}
          comma={comma}
          hiddenMark={t('rewards.screen.hiddenMark')}
          onPress={onOpen}
          secretLabel={t('rewards.screen.secret')}
          statusLabel={badgeStatusLabel(t, view.state)}
          tierLabel={t(`rewards.tier.${view.def.tier}`)}
          title={badgeTitle(t, locale, view.def)}
          view={view}
        />
      ))}
      {Array.from({ length: empty }, (_, index) => (
        <View key={`empty-${index}`} style={{ flex: 1 }} />
      ))}
    </View>
  );
}
