import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatDate, formatNumber, useLocale } from '@/core/i18n';
import { CONTENT_COLUMN_MAX_WIDTH } from '@/core/layout/ContentColumn';
import { HIDDEN_SCROLL_INDICATORS } from '@/core/layout/hide-scroll-indicators';
import { useTheme } from '@/core/theme';
import { weekStartFor, weekdayLabels } from '@/features/hijri/data/grid';
import { BackButton } from '@/shared/ui/BackButton';
import { Screen } from '@/shared/ui/Screen';
import { ScreenHeader } from '@/shared/ui/ScreenHeader';
import { SegmentedControl } from '@/shared/ui/SegmentedControl';
import { V2ListGroup } from '@/shared/ui/V2ListGroup';
import { V2PillButton } from '@/shared/ui/V2PillButton';

import { endPause, startPause } from '../data/pauses';
import { EveningReminderRow } from '../components/EveningReminderRow';
import { PauseRow } from '../components/PauseRow';
import { StreakHero } from '../components/StreakHero';
import { StreakLegend } from '../components/StreakLegend';
import { StreakMonthCalendar } from '../components/StreakMonthCalendar';
import { useStreaks, useStreakMonth } from '../state/rewards-store';
import type { StreakId } from '../state/contract';
import { shareStreak } from '../share';
import { creditedDays, localDay, monthCells, monthTitleOf } from '../streak-month';

/**
 * The streak screen, as the frame: one streak at a time, its gold hero (the number, the rule and the three numbers), the
 * month card with its legend at the bottom, the pause and the reminder rows, and the share.
 */
export function StreakScreen({ initial }: { initial: StreakId }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const view = useStreaks();
  const [streak, setStreak] = useState<StreakId>(initial);
  const [needsReading, setNeedsReading] = useState(false);

  const now = new Date();
  const todayKey = localDay(now);
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const [shown, setShown] = useState({ year: currentYear, month: currentMonth });
  const monthStates = useStreakMonth(streak, shown.year, shown.month);
  // The excuse reads the reading days, so it always checks the reading streak's months.
  const readingNow = useStreakMonth('reading', currentYear, currentMonth);
  const readingBefore = useStreakMonth('reading', currentMonth === 1 ? currentYear - 1 : currentYear, currentMonth === 1 ? 12 : currentMonth - 1);

  const cells = useMemo(
    () => monthCells(shown.year, shown.month, weekStartFor(locale), monthStates?.states ?? new Map(), todayKey),
    [shown, locale, monthStates, todayKey],
  );
  const weekdays = useMemo(() => weekdayLabels(locale), [locale]);
  const canGoNext = shown.year < currentYear || (shown.year === currentYear && shown.month < currentMonth);

  const onStart = (days: number) => {
    const credited = [...creditedDays(readingBefore?.states ?? new Map()), ...creditedDays(readingNow?.states ?? new Map())];
    const result = startPause(todayKey, days, credited);
    setNeedsReading(!result.ok && result.reason === 'needs_reading');
  };

  const onEnd = () => {
    endPause(todayKey);
    setNeedsReading(false);
  };

  const summary = view?.[streak] ?? null;
  const activeUntil = view?.activePause ? formatDate(new Date(`${view.activePause.to}T12:00:00`).getTime(), locale) : null;
  const streakOptions = [
    { key: 'reading' as const, label: t('rewards.streak.readingTab') },
    { key: 'azkar' as const, label: t('rewards.streak.azkarTab') },
  ];

  return (
    <Screen railInset={false} testID="streak-screen" topInset={false}>
      <ScrollView {...HIDDEN_SCROLL_INDICATORS} testID="streak-scroll" contentContainerStyle={{ alignSelf: 'center', maxWidth: CONTENT_COLUMN_MAX_WIDTH, width: '100%', gap: theme.size.blockGap, paddingBottom: insets.bottom + theme.space[6], paddingHorizontal: theme.space[5], paddingTop: insets.top + theme.space[4] }}>
        <ScreenHeader leading={<BackButton onPress={() => router.back()} />} title={t('rewards.streak.title')} />
        <SegmentedControl label={t('rewards.streak.title')} onChange={setStreak} options={streakOptions} testID="streak-segment" value={streak} />
        {summary === null ? null : (
          <StreakHero
            count={summary.current > 0 ? formatNumber(summary.current, locale) : null}
            description={t(streak === 'reading' ? 'rewards.streak.ruleReading' : 'rewards.streak.ruleAzkar')}
            startLabel={t('rewards.streak.start')}
            stats={[
              { value: formatNumber(summary.current, locale), label: t('rewards.streak.current') },
              { value: formatNumber(summary.longest, locale), label: t('rewards.streak.longestShort') },
              { value: formatNumber(summary.total, locale), label: t('rewards.streak.total') },
            ]}
            testID="streak-hero"
            unit={t('rewards.streak.consecutive', { count: summary.current })}
          />
        )}
        <StreakMonthCalendar
          canGoNext={canGoNext}
          cells={cells}
          legend={<StreakLegend streak={streak} testID="streak-legend" />}
          locale={locale}
          monthTitle={monthTitleOf(shown.year, shown.month, locale, (value) => formatNumber(value, locale))}
          onNext={() => setShown((value) => (value.month === 12 ? { year: value.year + 1, month: 1 } : { year: value.year, month: value.month + 1 }))}
          onPrevious={() => setShown((value) => (value.month === 1 ? { year: value.year - 1, month: 12 } : { year: value.year, month: value.month - 1 }))}
          streak={streak}
          testID="streak-calendar"
          weekdays={weekdays}
        />
        <V2ListGroup testID="streak-rows">
          <PauseRow activeUntil={activeUntil} needsReading={needsReading} onEnd={onEnd} onStart={onStart} />
          <EveningReminderRow />
        </V2ListGroup>
        <V2PillButton
          chevron={false}
          fullWidth
          icon={{ ios: 'square.and.arrow.up', android: 'share' }}
          label={t('rewards.streak.share')}
          onPress={() => summary && shareStreak(streak, summary.current)}
          testID="streak-share"
        />
      </ScrollView>
    </Screen>
  );
}
