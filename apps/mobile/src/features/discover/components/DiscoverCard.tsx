import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useLocale } from '@/core/i18n';
import { formatNumber } from '@/core/i18n/numbers';
import { useTheme } from '@/core/theme';
import { UiText, V2Card, V2ListGroup, V2Ring } from '@/shared/ui';

import { DISCOVER_CARD_ROW_COUNT, type DiscoverProgress, type DiscoverRowState } from '../progress';

import { DiscoverCardAction } from './DiscoverCardAction';
import { DiscoverDoneState } from './DiscoverDoneState';
import { DiscoverRow } from './DiscoverRow';

const RING = 44;
const RING_STROKE = 4;

/**
 * The Home card (ADR 0053 §1; screens/frames/redesign-v2/DiscoverV2Cards): a 44 pt ring, the title and the count, the
 * next rows, and «إخفاء» and «عرض الكل». The gold variant shows while there are new features. Once every row is done it
 * shows the «أحسنت» state. Presentational: the container wires the store and navigation.
 */
export function DiscoverCard({
  progress,
  onOpenRow,
  onViewAll,
  onHide,
  onFinish,
  testID = 'discover-card',
}: {
  progress: DiscoverProgress;
  onOpenRow: (row: DiscoverRowState) => void;
  onViewAll: () => void;
  onHide: () => void;
  onFinish: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();

  if (progress.mode === 'hidden') {
    return null;
  }

  if (progress.mode === 'done') {
    return <DiscoverDoneState onFinish={onFinish} />;
  }

  const rows = progress.pending.slice(0, DISCOVER_CARD_ROW_COUNT);
  const hasNew = progress.pending.some((row) => row.isNew);
  const fraction = progress.total > 0 ? progress.doneCount / progress.total : 0;

  return (
    <V2Card style={{ gap: theme.space[3] }} testID={testID} variant={hasNew ? 'gold' : 'plain'}>
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[3] }}>
        <V2Ring progress={fraction} size={RING} stroke={RING_STROKE} />
        <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
          <UiText accessibilityRole="header" variant="displaySm">
            {t('discover.title')}
          </UiText>
          <UiText tone="muted" variant="caption">
            {t('discover.progress', {
              done: formatNumber(progress.doneCount, locale),
              total: formatNumber(progress.total, locale),
            })}
          </UiText>
          {hasNew ? (
            <UiText tone="muted" variant="caption">
              {t('discover.newSubtitle')}
            </UiText>
          ) : null}
        </View>
      </View>
      <V2ListGroup>
        {rows.map((row) => (
          <DiscoverRow
            done={row.done}
            isNew={row.isNew}
            key={row.entry.id}
            onPress={() => onOpenRow(row)}
            testID={`discover-card-row-${row.entry.id}`}
            title={t(row.entry.titleKey)}
          />
        ))}
      </V2ListGroup>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <DiscoverCardAction label={t('discover.hide')} onPress={onHide} testID="discover-hide" tone="muted" />
        <DiscoverCardAction
          accessibilityLabel={t('discover.viewAllLabel')}
          label={t('discover.viewAll')}
          onPress={onViewAll}
          testID="discover-view-all"
          tone="gold"
        />
      </View>
    </V2Card>
  );
}
