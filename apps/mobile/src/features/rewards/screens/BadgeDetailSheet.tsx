import { useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatDate, formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { V2PillButton } from '@/shared/ui/V2PillButton';

import { badgeDescription, badgeTitle, progressLabel } from '../badge-copy';
import { groupOfFamily } from '../badge-groups';
import { nextInSeries } from '../badge-series';
import { BadgeDetailHero } from '../components/BadgeDetailHero';
import { BadgeHadithCard } from '../components/BadgeHadithCard';
import { BadgeNextLevel } from '../components/BadgeNextLevel';
import { SheetGrabber } from '../components/SheetGrabber';
import { useApprovedHadith } from '../hooks/useApprovedHadith';
import { shareBadge } from '../share';
import { useRewards } from '../state/rewards-store';
import { SheetCloseButton } from '../components/SheetCloseButton';

/**
 * A badge's sheet, as the frame: the grabber, the medal with its group pill, title, tier dots, what to do and the date
 * earned; then the next level of the series, the approved hadith when it has one, share (earned only) and close. A secret
 * badge that is not earned shows only its mark. The sheet has no header bar: the title sits under the medal.
 */
export function BadgeDetailSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const router = useRouter();
  const theme = useTheme();
  const { colors } = theme;
  const insets = useSafeAreaInsets();
  const view = useRewards();
  const found = view?.badges.find((badge) => badge.def.id === id) ?? null;
  const hadith = useApprovedHadith(found?.def.hadith);

  if (found === null || view === null) {
    return (
      <View style={{ paddingHorizontal: 20, paddingTop: 10 }}>
        <SheetGrabber />
        <SheetCloseButton label={t('rewards.detail.close')} onPress={onClose} testID="badge-close" />
      </View>
    );
  }

  const { def, state, earnedAt } = found;
  const secret = state === 'secret';
  const title = secret ? t('rewards.screen.hiddenMark') : badgeTitle(t, locale, def);
  const next = nextInSeries(view.badges, id);
  const medalState = state === 'earned' ? 'earned' : secret ? 'hidden' : 'locked';
  const collection = t(`rewards.collections.${def.hadith?.collection ?? 'bukhari'}`);
  const numberText = formatNumber(Number(hadith?.number ?? 0), locale);
  const reference = hadith === null ? collection : [collection, numberText].join(' · ');

  return (
    <View style={{ backgroundColor: colors.surfaceRaised, borderTopLeftRadius: 28, borderTopRightRadius: 28, flex: 1 }} testID="badge-detail">
      <ScrollView
        contentContainerStyle={{ gap: 14, paddingBottom: insets.bottom + 40, paddingHorizontal: 20, paddingTop: 10 }}
        showsVerticalScrollIndicator={false}
      >
        <SheetGrabber testID="badge-grabber" />
        <BadgeDetailHero
          art={def.art}
          description={secret ? t('rewards.screen.secretHint') : badgeDescription(t, locale, def)}
          earned={state === 'earned'}
          earnedLine={earnedAt === null ? null : t('rewards.detail.earnedOn', { date: formatDate(earnedAt, locale) })}
          groupLine={t('rewards.detail.group', { group: t(`rewards.groups.${groupOfFamily(def.family)}`), tier: t(`rewards.tier.${def.tier}`) })}
          hiddenMark={t('rewards.screen.hiddenMark')}
          medalState={medalState}
          testID="badge-detail-hero"
          title={title}
          tier={def.tier}
        />
        {secret || next === null ? null : (
          <BadgeNextLevel
            fraction={next.progress.target > 0 ? next.progress.value / next.progress.target : 0}
            line={t('rewards.detail.next', { title: badgeTitle(t, locale, next.def) })}
            progressLabel={progressLabel(t, locale, next)}
            testID="badge-next"
          />
        )}
        {secret || hadith === null ? null : (
          <BadgeHadithCard
            label={t('rewards.detail.sunnah')}
            onOpen={() => router.push(`/hadith/${hadith.collectionSlug}/hadith/${hadith.number}` as Href)}
            openLabel={t('rewards.detail.sunnah')}
            reference={reference}
            testID="badge-hadith"
            text={hadith.textAr}
          />
        )}
        {state === 'earned' ? (
          <V2PillButton chevron={false} fullWidth label={t('rewards.detail.share')} onPress={() => shareBadge(title)} testID="badge-share" />
        ) : null}
        <SheetCloseButton label={t('rewards.detail.close')} onPress={onClose} testID="badge-close" />
      </ScrollView>
    </View>
  );
}
