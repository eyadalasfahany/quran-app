import { FlashList } from '@shopify/flash-list';
import { useRouter, type Href } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatNumber, useLocale } from '@/core/i18n';
import { CONTENT_COLUMN_MAX_WIDTH, useWindowClass } from '@/core/layout';
import { goBackOr, MENU_TAB } from '@/core/navigation/go-back';
import { readHref } from '@/core/navigation/read-href';
import { useTheme } from '@/core/theme';
import { BackButton } from '@/shared/ui/BackButton';
import { Screen } from '@/shared/ui/Screen';
import { ScreenHeader } from '@/shared/ui/ScreenHeader';
import { SegmentedControl } from '@/shared/ui/SegmentedControl';
import { SkeletonGroup } from '@/shared/ui/SkeletonGroup';
import { spokenComma } from '@/shared/ui/v2-tone';
import { UiText } from '@/shared/ui/UiText';
import { V2GroupTitle } from '@/shared/ui/V2GroupTitle';
import { V2ListGroup } from '@/shared/ui/V2ListGroup';

import { badgeGoal, badgeTitle, countLabel, progressLabel } from '../badge-copy';
import { BADGE_GROUP_IDS, GROUP_TONE } from '../badge-groups';
import { BadgeGridRow } from '../components/BadgeGridRow';
import { NearestBadgeRow } from '../components/NearestBadgeRow';
import { RewardsEmptyCard } from '../components/RewardsEmptyCard';
import { StreakCard } from '../components/StreakCard';
import { gridItemsFor, type GridGroup, type GridItem } from '../grid-rows';
import { useRecentStreakStates } from '../hooks/useRecentStreakStates';
import type { StreakId } from '../state/contract';
import { useRewards, useStreaks } from '../state/rewards-store';
import { streakStatus } from '../streak-status';
import { localDay } from '../streak-month';

/** The grid's columns by window class: three on a phone, more as the window grows. */
export function columnsFor(windowClass: 'compact' | 'medium' | 'expanded'): number {
  return windowClass === 'compact' ? 3 : windowClass === 'medium' ? 4 : 5;
}

/** The encoded path of a badge: an id may hold «:» (a surah, a juz), which must not split the route. */
export function badgeHref(id: string): Href {
  return `/rewards/badge/${encodeURIComponent(id)}` as Href;
}

/**
 * The rewards screen, as the frame: the two streak cards, the first-use card while nothing is earned, the three badges you
 * are closest to, then every badge by group, each group one card in one virtualised list. Each badge is its own cell, so a
 * higher level never replaces a lower one.
 */
export function RewardsScreen() {
  const { t } = useTranslation();
  const locale = useLocale();
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const comma = spokenComma(locale);
  const columns = columnsFor(useWindowClass());
  const view = useRewards();
  const streaks = useStreaks();
  const todayKey = localDay(new Date());
  const readingStates = useRecentStreakStates('reading', todayKey);
  const azkarStates = useRecentStreakStates('azkar', todayKey);
  const [group, setGroup] = useState<GridGroup>('all');

  const items = useMemo<GridItem[]>(() => (view ? gridItemsFor(view.badges, group, columns) : []), [view, group, columns]);

  const openBadge = useCallback((id: string) => router.push(badgeHref(id)), [router]);
  const openStreak = useCallback((streak: StreakId) => router.push(`/rewards/streak?streak=${streak}` as Href), [router]);
  const startReading = useCallback(() => router.push(readHref('1:1')), [router]);

  const groupOptions = useMemo(
    () => [
      { key: 'all' as GridGroup, label: t('rewards.groups.all') },
      ...BADGE_GROUP_IDS.map((id) => ({ key: id as GridGroup, label: t(`rewards.groups.${id}`) })),
    ],
    [t],
  );

  const daysText = (count: number) => t('rewards.streak.days', { count, formatted: formatNumber(count, locale) });

  const streakCards = streaks === null
    ? null
    : (['reading', 'azkar'] as const).map((streak) => {
        const summary = streaks[streak];
        const status = streakStatus(streak, streaks);
        const statusText = t(status.key);
        const longest = summary.longest > 0 ? t('rewards.streak.longest', { days: daysText(summary.longest) }) : null;
        const countText = status.start ? t('rewards.streak.start') : daysText(summary.current);
        const tone = status.start ? 'muted' : status.done ? 'brand' : 'goldInk';
        const name = t(`rewards.streak.${streak}`);
        return (
          <StreakCard
            key={streak}
            accessibilityLabel={[name, countText, statusText, longest].filter((part): part is string => part !== null).join(comma)}
            count={formatNumber(summary.current, locale)}
            longest={longest}
            onPress={() => openStreak(streak)}
            start={status.start}
            startLabel={t('rewards.streak.start')}
            states={streak === 'reading' ? readingStates : azkarStates}
            status={statusText}
            statusIcon={status.icon}
            streak={streak}
            testID={`streak-card-${streak}`}
            title={name}
            tone={tone}
            unit={t('rewards.streak.dayUnit', { count: summary.current })}
          />
        );
      });

  const header = (
    <View style={{ gap: theme.size.blockGap, paddingTop: insets.top + theme.space[4] }} testID="rewards-header">
      <ScreenHeader hint={t('rewards.screen.intention')} leading={<BackButton onPress={() => goBackOr(MENU_TAB)} />} title={t('rewards.screen.title')} />
      {streakCards === null ? null : <View style={{ flexDirection: 'row', gap: 12 }}>{streakCards}</View>}
      {view === null ? (
        <SkeletonGroup testID="rewards-loading">
          <View style={{ height: 96 }} />
        </SkeletonGroup>
      ) : (
        <>
          {view.earnedCount === 0 ? (
            <RewardsEmptyCard
              action={t('rewards.screen.startReading')}
              body={t('rewards.screen.emptyBody')}
              onAction={startReading}
              testID="rewards-empty"
              title={t('rewards.screen.emptyTitle')}
            />
          ) : null}
          <V2GroupTitle testID="rewards-nearest-title" title={t('rewards.screen.nearest')} tone="gold" />
          <V2ListGroup testID="rewards-nearest">
            {view.nearest.map((near) => (
              <NearestBadgeRow
                key={near.def.id}
                count={countLabel(t, locale, near)}
                description={badgeGoal(t, locale, near.def)}
                onOpen={openBadge}
                progress={progressLabel(t, locale, near)}
                title={badgeTitle(t, locale, near.def)}
                view={near}
              />
            ))}
          </V2ListGroup>
          <View style={{ alignItems: 'baseline', flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
            <UiText variant="displaySm">{t('rewards.screen.all')}</UiText>
            <UiText tone="muted" variant="label">
              {t('rewards.screen.ofTotal', { value: formatNumber(view.earnedCount, locale), total: formatNumber(view.total, locale) })}
            </UiText>
          </View>
          <SegmentedControl label={t('rewards.screen.all')} onChange={setGroup} options={groupOptions} scrollable bleed={theme.space[5]} testID="rewards-groups" value={group} />
        </>
      )}
    </View>
  );

  return (
    <Screen railInset={false} testID="rewards-screen" topInset={false}>
      {/* The reading column, centred on an iPad. */}
      <View style={{ alignSelf: 'center', flex: 1, maxWidth: CONTENT_COLUMN_MAX_WIDTH, width: '100%' }} testID="rewards-column">
        <FlashList
          contentContainerStyle={{ paddingBottom: insets.bottom + theme.space[6], paddingHorizontal: theme.space[5] }}
          data={items}
          getItemType={(item) => item.kind}
          keyExtractor={(item) => item.key}
          ListHeaderComponent={header}
          renderItem={({ item }) =>
            item.kind === 'header' ? (
              <View style={{ paddingBottom: theme.space[3], paddingTop: theme.space[6] }}>
                <V2GroupTitle title={t(`rewards.groups.${item.group}`)} tone={GROUP_TONE[item.group]} />
              </View>
            ) : (
              <BadgeGridRow cells={item.cells} columns={columns} onOpen={openBadge} position={item.position} />
            )
          }
          scrollsToTop={false}
          showsVerticalScrollIndicator={false}
        />
      </View>
    </Screen>
  );
}
