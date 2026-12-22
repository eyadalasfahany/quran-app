import { type Href, Redirect, router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { openContentDb, useContentDb } from '@/core/db/content/open';
import { formatDate, formatNumber, useLocale } from '@/core/i18n';
import { ContentColumn, HIDDEN_SCROLL_INDICATORS } from '@/core/layout';
import { goBackOr } from '@/core/navigation/go-back';
import { useTheme } from '@/core/theme';
import { syncDailyReminder } from '@/features/notifications/reminder-service';
import { idToVerseKey } from '@/features/reader/data/verses';
import { BackButton, Button, ConfirmDialog, IconButton, Screen, UiText } from '@/shared/ui';

import { DailyWirdCard } from '../components/DailyWirdCard';
import { KhatmaProgressGrid } from '../components/KhatmaProgressGrid';
import { KhatmaTypeChip } from '../components/KhatmaTypeChip';
import { LiveKhatmaReminders } from '../components/LiveKhatmaReminders';
import { endPlan, toLocalDateString, usePlan } from '../data';
import { useKhatmaViews } from '../hooks/useKhatmaViews';
import { khatmaName } from '../khatma-name';
import { rangeLabel, versePlace } from '../khatma-range';
import { resyncKhatmaReminders } from '../reminders/resync';
import { resolveWirdRange } from '../wird-range';

const EDIT_ICON = { ios: 'pencil', android: 'edit' } as const;
const END_PLAN_ICON = { ios: 'stop.circle', android: 'stop_circle' } as const;

export function KhatmaDetailsScreen({ planId, testID = 'screen-khatma-details' }: { planId: string; testID?: string }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { ready } = useContentDb();
  const views = useKhatmaViews();
  const planQuery = usePlan(planId);
  const endedPlan = planQuery.data[0] ?? null;
  const view = views.find((candidate) => candidate.plan.id === planId) ?? null;
  const plan = view?.plan ?? endedPlan;
  const today = toLocalDateString(new Date());
  const [endOpen, setEndOpen] = useState(false);
  const leaving = useRef(false);

  const executor = useMemo(() => {
    if (!ready) {
      return null;
    }
    try {
      return openContentDb().executor;
    } catch {
      return null;
    }
  }, [ready]);

  const started = view !== null && !view.upcoming;

  const wirdRange = useMemo(() => {
    if (executor === null || view === null || !started || view.progress.todayTarget === 0) {
      return null;
    }
    try {
      const range = resolveWirdRange(executor, {
        startVerseId: view.plan.startVerseId,
        startPage: view.bounds.startPage,
        endVerseId: view.plan.endVerseId,
        endPage: view.bounds.endPage,
        logs: view.logs,
        today,
        todayTarget: view.progress.todayTarget,
      });
      if (range === null) {
        return null;
      }
      const from = versePlace(executor, range.from.id, t, locale);
      const to = versePlace(executor, range.to.id, t, locale);
      return from === '' || to === '' ? null : { ayahCount: range.ayahCount, from, to };
    } catch {
      return null;
    }
  }, [executor, locale, started, t, today, view]);

  // The reader opens at the furthest ayah logged so far, or at the khatma's first ayah before any reading.
  const continueVerseKey = useMemo(() => {
    if (executor === null || view === null || !started) {
      return null;
    }
    const markerVerseId = view.logs.length === 0 ? null : Math.max(...view.logs.map((log) => log.lastVerseId));
    return idToVerseKey(executor, markerVerseId ?? view.plan.startVerseId) ?? null;
  }, [executor, started, view]);

  const scope = useMemo(() => {
    if (executor === null || plan === null) {
      return null;
    }
    return rangeLabel(executor, { startVerseId: plan.startVerseId, endVerseId: plan.endVerseId }, t, locale);
  }, [executor, locale, plan, t]);

  const headerName = plan === null ? '' : khatmaName(plan, t, locale);
  const startsOn =
    view === null || !view.upcoming
      ? null
      : t('khatma.list.startsOn', {
          date: formatDate(new Date(`${view.plan.startDate}T00:00:00`).getTime(), locale),
          duration: t('khatma.durationDays', {
            count: view.plan.durationDays,
            formatted: formatNumber(view.plan.durationDays, locale),
          }),
        });
  const completedOn =
    endedPlan === null || endedPlan.status !== 'completed' || endedPlan.completedAt === null
      ? null
      : t('khatma.list.completedOn', { date: formatDate(endedPlan.completedAt, locale) });

  const onEndPlan = () => {
    setEndOpen(false);
    endPlan(planId, 'abandoned');
    // Tomorrow's reminder must not name the ended khatma (spec §13).
    void syncDailyReminder();
    void resyncKhatmaReminders();
    leaving.current = true;
  };
  // Leaves once the dialog has gone: on iOS, leaving under a dialog that is still closing can leave an invisible layer over
  // the app that takes every touch.
  const onEndDialogHidden = () => {
    if (leaving.current) {
      leaving.current = false;
      goBackOr('/khatma' as Href);
    }
  };

  // A link to a khatma that is no longer stored (its data was cleared) opens the list, not an empty page.
  if (plan === null && planQuery.updatedAt !== undefined) {
    return <Redirect href={'/khatma' as Href} />;
  }

  return (
    <Screen testID={testID} topInset={false}>
      {/* One centred column, capped like the reading column (ADR 0036). */}
      <ContentColumn gutter={theme.space[4]} testID="khatma-details-column">
        <ScrollView
          {...HIDDEN_SCROLL_INDICATORS}
          contentContainerStyle={{
            gap: theme.space[4],
            paddingBottom: insets.bottom + theme.space[4],
            paddingTop: insets.top + theme.space[4],
          }}
          style={{ flex: 1 }}
          testID="khatma-details-scroll"
        >
          <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[2] }}>
            <BackButton onPress={() => goBackOr('/khatma' as Href)} testID="khatma-details-back" />
            <UiText accessibilityRole="header" style={{ flex: 1, fontSize: 26, lineHeight: 36 }} variant="displayMd">
              {headerName}
            </UiText>
            {view === null ? null : (
              <IconButton
                icon={EDIT_ICON}
                label={t('khatma.details.edit')}
                onPress={() => router.push(`/khatma/form?id=${planId}` as Href)}
                testID="khatma-details-edit"
                variant="raised"
              />
            )}
          </View>

          {plan === null ? null : (
            <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[2] }}>
              <KhatmaTypeChip type={plan.type} />
              {scope === null ? null : (
                <UiText style={{ flex: 1 }} tone="muted" variant="caption">
                  {scope}
                </UiText>
              )}
            </View>
          )}

          {started && view !== null ? (
            <DailyWirdCard pagesPerDay={view.progress.todayTarget} range={wirdRange} />
          ) : null}

          {started && view !== null ? (
            <KhatmaProgressGrid
              dayIndex={view.progress.dayIndex}
              durationDays={view.plan.durationDays}
              loggedDates={new Set(view.logs.map((log) => log.date))}
              pagesTotal={t('khatma.details.pagesTotal', {
                read: formatNumber(view.progress.pagesRead, locale),
                total: formatNumber(view.progress.pagesTotal, locale),
              })}
              readToday={t('khatma.details.readToday', {
                pages: t('khatma.list.pagesOf', {
                  count: view.progress.todayTarget,
                  read: formatNumber(view.progress.pagesToday, locale),
                  total: formatNumber(view.progress.todayTarget, locale),
                }),
              })}
              startDate={view.plan.startDate}
              today={today}
              todayFraction={view.doneToday ? 1 : view.progress.pagesToday / view.progress.todayTarget}
            />
          ) : null}

          {startsOn === null ? null : (
            <UiText testID="khatma-details-starts-on" tone="muted" variant="caption">
              {startsOn}
            </UiText>
          )}
          {completedOn === null ? null : (
            <UiText testID="khatma-details-completed-on" tone="muted" variant="caption">
              {completedOn}
            </UiText>
          )}

          {view === null ? null : <LiveKhatmaReminders planId={planId} />}

          {view === null ? null : (
            <Button
              label={t('khatma.endPlan.action')}
              onPress={() => setEndOpen(true)}
              style={{ alignSelf: 'center', borderWidth: 0 }}
              testID="khatma-details-end"
              variant="danger"
            />
          )}

          {continueVerseKey === null ? null : (
            <Button
              label={t('khatma.list.continue')}
              onPress={() => router.push(`/read/${continueVerseKey}?place=1&khatma=${planId}` as Href)}
              stretch
              testID="khatma-details-continue"
              variant="primary"
            />
          )}
        </ScrollView>
      </ContentColumn>
      <ConfirmDialog
        cancelLabel={t('khatma.endPlan.cancel')}
        confirmLabel={t('khatma.endPlan.confirm')}
        destructive
        icon={END_PLAN_ICON}
        message={t('khatma.endPlan.message')}
        onCancel={() => setEndOpen(false)}
        onConfirm={onEndPlan}
        onHidden={onEndDialogHidden}
        testID="khatma-details-end-dialog"
        title={t('khatma.endPlan.title')}
        visible={endOpen}
      />
    </Screen>
  );
}
