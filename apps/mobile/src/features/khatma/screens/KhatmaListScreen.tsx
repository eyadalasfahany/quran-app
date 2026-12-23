import { type Href, router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useContentDb } from '@/core/db/content/open';
import { formatDate, formatNumber, useLocale } from '@/core/i18n';
import { ContentColumn, HIDDEN_SCROLL_INDICATORS } from '@/core/layout';
import { goBackOr, MENU_TAB } from '@/core/navigation/go-back';
import { useTheme } from '@/core/theme';
import { BackButton, IconButton, Screen, UiText, V2ListGroup, V2ListRow } from '@/shared/ui';

import { KhatmaCard } from '../components/KhatmaCard';
import { KhatmaSectionTitle } from '../components/KhatmaSectionTitle';
import { useActivePlans, useCompletedPlans } from '../data';
import { useKhatmaViews } from '../hooks/useKhatmaViews';
import { khatmaName } from '../khatma-name';
import { useAllKhatmaReminders } from '../reminders/hooks';
import { khatmaReminderLabel } from '../reminders/label';
import { KhatmaFormScreen } from './KhatmaFormScreen';

const ADD_ICON = { ios: 'plus', android: 'add' } as const;
const CALENDAR_ICON = { ios: 'calendar', android: 'calendar_month' } as const;
const CHECK_ICON = { ios: 'checkmark', android: 'check' } as const;

/** The day of a «YYYY-MM-DD» start, at local midnight. */
function startMillis(startDate: string): number {
  return new Date(`${startDate}T00:00:00`).getTime();
}

export function KhatmaListScreen({ testID = 'screen-khatma-list' }: { testID?: string }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { ready } = useContentDb();
  const views = useKhatmaViews();
  const active = useActivePlans();
  const completedQuery = useCompletedPlans();
  const completed = completedQuery.data;
  const reminders = useAllKhatmaReminders();

  // Only a loaded, empty list opens the form: until both reads answer (updatedAt) nothing shows under the header.
  const loaded = ready && active.updatedAt !== undefined && completedQuery.updatedAt !== undefined;
  if (loaded && active.data.length === 0 && completed.length === 0) {
    return <KhatmaFormScreen />;
  }

  const today = views.filter((view) => !view.upcoming);
  const upcoming = views.filter((view) => view.upcoming);
  const openDetails = (planId: string) => router.push(`/khatma/${planId}` as Href);

  return (
    <Screen testID={testID} topInset={false}>
      {/* The list is one centred column, capped like the reading column (ADR 0036). */}
      <ContentColumn gutter={theme.space[4]} testID="khatma-list-column">
        <ScrollView
          {...HIDDEN_SCROLL_INDICATORS}
          contentContainerStyle={{
            gap: theme.space[4],
            paddingBottom: insets.bottom + theme.space[4],
            paddingTop: insets.top + theme.space[4],
          }}
          style={{ flex: 1 }}
          testID="khatma-list-scroll"
        >
          <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[2] }}>
            <BackButton onPress={() => goBackOr(MENU_TAB)} testID="khatma-list-back" />
            <UiText accessibilityRole="header" style={{ flex: 1, fontSize: 26, lineHeight: 36 }} variant="displayMd">
              {t('khatma.list.title')}
            </UiText>
            <IconButton
              icon={ADD_ICON}
              label={t('khatma.list.add')}
              onPress={() => router.push('/khatma/form' as Href)}
              testID="khatma-list-add"
              variant="raised"
            />
          </View>

          {today.length === 0 ? null : (
            <View style={{ gap: theme.space[3] }} testID="khatma-list-today">
              <KhatmaSectionTitle title={t('khatma.list.today')} />
              {today.map((view) => (
                <KhatmaCard
                  dayIndex={view.progress.dayIndex}
                  doneToday={view.doneToday}
                  durationDays={view.plan.durationDays}
                  key={view.plan.id}
                  name={khatmaName(view.plan, t, locale)}
                  onPress={() => openDetails(view.plan.id)}
                  pagesToday={view.progress.pagesToday}
                  progress={view.progress.pagesTotal === 0 ? 0 : view.progress.pagesRead / view.progress.pagesTotal}
                  reminderLabel={khatmaReminderLabel(
                    reminders.filter((reminder) => reminder.planId === view.plan.id),
                    t,
                    locale,
                  )}
                  testID={`khatma-card-${view.plan.id}`}
                  todayTarget={view.progress.todayTarget}
                  type={view.plan.type}
                />
              ))}
            </View>
          )}

          {upcoming.length === 0 ? null : (
            <View style={{ gap: theme.space[3] }} testID="khatma-list-upcoming">
              <KhatmaSectionTitle title={t('khatma.list.upcoming')} />
              <V2ListGroup>
                {upcoming.map((view) => (
                  <V2ListRow
                    icon={CALENDAR_ICON}
                    key={view.plan.id}
                    onPress={() => openDetails(view.plan.id)}
                    subtitle={t('khatma.list.startsOn', {
                      date: formatDate(startMillis(view.plan.startDate), locale),
                      duration: t('khatma.durationDays', {
                        count: view.plan.durationDays,
                        formatted: formatNumber(view.plan.durationDays, locale),
                      }),
                    })}
                    testID={`khatma-row-${view.plan.id}`}
                    title={khatmaName(view.plan, t, locale)}
                    tone="green"
                  />
                ))}
              </V2ListGroup>
            </View>
          )}

          {completed.length === 0 ? null : (
            <View style={{ gap: theme.space[3] }} testID="khatma-list-completed">
              <KhatmaSectionTitle title={t('khatma.list.completed')} />
              <V2ListGroup>
                {completed.map((plan) => (
                  <V2ListRow
                    icon={CHECK_ICON}
                    key={plan.id}
                    onPress={() => openDetails(plan.id)}
                    subtitle={
                      plan.completedAt === null
                        ? undefined
                        : t('khatma.list.completedOn', { date: formatDate(plan.completedAt, locale) })
                    }
                    testID={`khatma-row-${plan.id}`}
                    title={khatmaName(plan, t, locale)}
                    tone="green"
                  />
                ))}
              </V2ListGroup>
            </View>
          )}
        </ScrollView>
      </ContentColumn>
    </Screen>
  );
}
