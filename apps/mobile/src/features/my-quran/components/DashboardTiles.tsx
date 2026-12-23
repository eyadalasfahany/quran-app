import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { BadgeMedal } from '@/features/rewards/components/BadgeMedal';

import { DashboardTile } from './DashboardTile';

export type DashboardTilesProps = {
  badgesEarned: number;
  badgesTotal: number;
  /** The active khatma's day and length, or null when no khatma is running. */
  khatma: { day: number; total: number } | null;
  onOpenBadges: () => void;
  onOpenKhatma: () => void;
  testID?: string;
};

/** The badges tile (earned of total) and the khatma tile (the day of the plan), side by side as the frame draws them. */
export function DashboardTiles({
  badgesEarned,
  badgesTotal,
  khatma,
  onOpenBadges,
  onOpenKhatma,
  testID = 'dashboard-tiles',
}: DashboardTilesProps) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const badgeProgress = badgesTotal > 0 ? badgesEarned / badgesTotal : 0;
  const khatmaProgress = khatma !== null && khatma.total > 0 ? khatma.day / khatma.total : 0;

  return (
    <View style={{ flexDirection: 'row', gap: theme.space[2] + 2 }} testID={testID}>
      <DashboardTile
        leading={<BadgeMedal art="mushaf" size={44} state="earned" tier="gold" />}
        onPress={onOpenBadges}
        progress={badgeProgress}
        subtitle={t('myQuran.dashboard.tiles.badgesOf', {
          earned: formatNumber(badgesEarned, locale),
          total: formatNumber(badgesTotal, locale),
        })}
        testID={`${testID}-badges`}
        title={t('myQuran.dashboard.tiles.badges')}
      />
      <DashboardTile
        leading={<BadgeMedal art="khatma" size={44} state="earned" tier="silver" />}
        onPress={onOpenKhatma}
        progress={khatmaProgress}
        subtitle={
          khatma === null
            ? t('myQuran.dashboard.tiles.khatmaStart')
            : t('myQuran.dashboard.tiles.khatmaDay', {
                day: formatNumber(khatma.day, locale),
                total: formatNumber(khatma.total, locale),
              })
        }
        testID={`${testID}-khatma`}
        title={t('myQuran.dashboard.tiles.khatma')}
      />
    </View>
  );
}
