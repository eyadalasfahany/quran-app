import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useLocale } from '@/core/i18n';
import { formatNumber } from '@/core/i18n/numbers';
import { useTheme } from '@/core/theme';
import { UiText, V2Card, V2Ring } from '@/shared/ui';

const RING = 64;
const RING_STROKE = 6;

/**
 * The gold summary at the top of the checklist (screens/frames/redesign-v2/DiscoverV2): a 64 pt ring with «done/total»
 * in it, and the progress line beside it. The ring is decorative; the line carries the words.
 */
export function DiscoverSummaryCard({ done, total, testID = 'discover-summary' }: { done: number; total: number; testID?: string }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const fraction = total > 0 ? done / total : 0;

  return (
    <V2Card style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[4] }} testID={testID} variant="gold">
      <V2Ring fill={theme.colors.gold} progress={fraction} size={RING} stroke={RING_STROKE}>
        <UiText variant="caption" weight={600}>
          {`${formatNumber(done, locale)}/${formatNumber(total, locale)}`}
        </UiText>
      </V2Ring>
      <View style={{ flex: 1, minWidth: 0 }}>
        <UiText variant="subhead" weight={600}>
          {t('discover.progressSummary', { done: formatNumber(done, locale), total: formatNumber(total, locale) })}
        </UiText>
      </View>
    </V2Card>
  );
}
