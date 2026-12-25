import { router, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useLocale } from '@/core/i18n';
import { useAzkarAvailable, useSessionCategoryProgress } from '@/features/azkar/data';
import { azkarHref } from '@/features/azkar/routes';
import { GoalLinkRow } from '@/features/daily-goals/components/GoalLinkRow';
import { GoalsListCard } from '@/features/daily-goals/components/GoalsListCard';
import { RemindersEntryRow } from '@/features/reminders/components/RemindersEntryRow';
import { DailyReminderRow } from '@/features/settings/components/DailyReminderRow';

/**
 * The reminders of «أهدافي اليومية», inside the muhasaba (ADR 0153): the prayer notifications, each Azkar session's own
 * reminder, the daily reading reminder, and the reminders hub (Friday's Surat al-Kahf among them). One schedule: a
 * reminder set here is the same one shown there.
 */
export function MuhasabaReminders({ testID = 'muhasaba-reminders' }: { testID?: string }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const azkarAvailable = useAzkarAvailable();
  const sessions = useSessionCategoryProgress(locale);

  return (
    <GoalsListCard testID={testID}>
      <GoalLinkRow onPress={() => router.push('/salah' as Href)} testID={`${testID}-prayers`} title={t('dailyGoals.prayerNotifications')} />
      {azkarAvailable
        ? sessions.map((session) => (
            <GoalLinkRow
              key={session.id}
              onPress={() => router.push(azkarHref.reminders({ category: session.id }))}
              testID={`${testID}-${session.id}`}
              title={t('dailyGoals.bell', { name: session.title })}
            />
          ))
        : null}
      <DailyReminderRow />
      <RemindersEntryRow subtitle={t('dailyGoals.remindersHint')} testID={`${testID}-hub`} title={t('dailyGoals.reminders')} />
    </GoalsListCard>
  );
}
