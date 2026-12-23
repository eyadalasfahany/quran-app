import { useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatDate, formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { RouteSheetCard } from '@/features/reader/components/ModalSheet';
import { useSheet } from '@/features/reader/components/sheet-context';
import { V2PillButton } from '@/shared/ui/V2PillButton';

import { badgeDescription, badgeTitle, progressLabel } from '../badge-copy';
import { groupOfFamily } from '../badge-groups';
import { nextInSeries } from '../badge-series';
import { BadgeDetailHero } from '../components/BadgeDetailHero';
import { BadgeHadithCard } from '../components/BadgeHadithCard';
import { BadgeNextLevel } from '../components/BadgeNextLevel';
import { useApprovedHadith } from '../hooks/useApprovedHadith';
import { shareBadge } from '../share';
import { useRewards } from '../state/rewards-store';
import { SheetCloseButton } from '../components/SheetCloseButton';

/**
 * A badge's sheet, in the app's sheet (ADR 0139): it opens at half on the medal with its group pill, title, tier dots,
 * what to do and the date earned; dragged up, it shows the next level of the series and the approved hadith when it has
 * one. Share (earned only) and close stay in view under them. It has no header bar: the title sits under the medal.
 */
export function BadgeDetailSheet({ id }: { id: string }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const router = useRouter();
  const theme = useTheme();
  const close = useSheet()?.close;
  const view = useRewards();
  const found = view?.badges.find((badge) => badge.def.id === id) ?? null;
  const hadith = useApprovedHadith(found?.def.hadith);

  const closeButton = <SheetCloseButton label={t('rewards.detail.close')} onPress={() => close?.()} testID="badge-close" />;

  if (found === null || view === null) {
    return (
      <RouteSheetCard footer={closeButton} testID="badge-detail">
        {null}
      </RouteSheetCard>
    );
  }

  const { def, state, earnedAt } = found;
  const title = badgeTitle(t, locale, def);
  const next = nextInSeries(view.badges, id);
  const medalState = state === 'earned' ? 'earned' : 'locked';
  const collection = t(`rewards.collections.${def.hadith?.collection ?? 'bukhari'}`);
  const numberText = formatNumber(Number(hadith?.number ?? 0), locale);
  const reference = hadith === null ? collection : [collection, numberText].join(' · ');

  return (
    <RouteSheetCard
      footer={
        state === 'earned' ? (
          // Side by side, so half the window has room for the medal above them.
          <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[3] }}>
            <View style={{ flex: 1 }}>
              <V2PillButton chevron={false} fullWidth label={t('rewards.detail.share')} onPress={() => shareBadge(title)} testID="badge-share" />
            </View>
            {closeButton}
          </View>
        ) : (
          closeButton
        )
      }
      gap={14}
      testID="badge-detail"
    >
      <BadgeDetailHero
        art={def.art}
        description={badgeDescription(t, locale, def)}
        earned={state === 'earned'}
        earnedLine={earnedAt === null ? null : t('rewards.detail.earnedOn', { date: formatDate(earnedAt, locale) })}
        groupLine={t('rewards.detail.group', { group: t(`rewards.groups.${groupOfFamily(def.family)}`), tier: t(`rewards.tier.${def.tier}`) })}
        medalState={medalState}
        testID="badge-detail-hero"
        title={title}
        tier={def.tier}
      />
      {next === null ? null : (
        <BadgeNextLevel
          fraction={next.progress.target > 0 ? next.progress.value / next.progress.target : 0}
          line={t('rewards.detail.next', { title: badgeTitle(t, locale, next.def) })}
          progressLabel={progressLabel(t, locale, next)}
          testID="badge-next"
        />
      )}
      {hadith === null ? null : (
        <BadgeHadithCard
          label={t('rewards.detail.sunnah')}
          onOpen={() => router.push(`/hadith/${hadith.collectionSlug}/hadith/${hadith.number}` as Href)}
          openLabel={t('rewards.detail.sunnah')}
          reference={reference}
          testID="badge-hadith"
          text={hadith.textAr}
        />
      )}
    </RouteSheetCard>
  );
}
