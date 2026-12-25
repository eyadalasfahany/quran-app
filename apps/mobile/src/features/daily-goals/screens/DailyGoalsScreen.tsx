import { router, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useLocale } from '@/core/i18n';
import { useAzkarAvailable, useSessionCategoryProgress } from '@/features/azkar/data';
import { azkarHref } from '@/features/azkar/routes';
import { useActivePlans } from '@/features/khatma/data';
import { SheetHost } from '@/features/reader/components/SheetHost';
import { useSheet } from '@/features/reader/components/sheet-context';
import { DailyReminderRow } from '@/features/settings/components/DailyReminderRow';
import { RemindersEntryRow } from '@/features/reminders/components/RemindersEntryRow';
import { useMisbahaGoalDone, useSibhaTodayTotal, setMisbahaGoalDone } from '@/features/sibha/data/store';
import { StepperRow, ToggleRow } from '@/shared/ui';

import { DailyGoalsSheet } from '../components/DailyGoalsSheet';
import { GoalLinkRow } from '../components/GoalLinkRow';
import { GoalRowWithBell } from '../components/GoalRowWithBell';
import { GoalsListCard } from '../components/GoalsListCard';
import { MISBAHA_GOAL_DEFAULT, MISBAHA_GOAL_MAX, MISBAHA_GOAL_MIN, setMisbahaGoalOn, setSessionGoal, setWirdGoal, stepMisbahaGoal } from '../data/goals';
import { markDiscovered } from '@/features/discover/store';
import { DiscoverTipCard } from '@/features/discover/components/DiscoverTipCard';

import { useDailyGoals } from '../hooks/useDailyGoals';

/**
 * The «أهدافي اليومية» sheet (ADR 0034), opened from Home's progress card. It is hosted in a SheetHost like every other
 * sheet, so it slides up and drags between detents, and Reduce Motion fades it.
 */
export function DailyGoalsScreen() {
  return (
    <SheetHost testID="daily-goals-sheet">
      <DailyGoalsCard />
    </SheetHost>
  );
}

/**
 * The goals card inside the sheet. The wird toggle appears only with an active plan (otherwise «ابدأ ختمة»), the Azkar
 * sessions only with Azkar content, each with a bell to its reminder sheet. Every change is saved at once. Composition
 * and wiring only.
 */
function DailyGoalsCard() {
  const { t } = useTranslation();
  const locale = useLocale();
  const sheet = useSheet();
  const { goals, update } = useDailyGoals();
  // A goal that is set ticks «وردك اليومي أو الختمة» (ADR 0053). Turning every goal off does not tick it.
  const commit = (next: Parameters<typeof update>[0]) => {
    update(next);
    if (next.wird || next.sessions.length > 0 || next.misbahaTarget !== null) {
      markDiscovered('worship.goals');
    }
  };
  const noPlan = useActivePlans().data.length === 0;
  const azkarAvailable = useAzkarAvailable();
  const sessions = useSessionCategoryProgress(locale);
  const misbahaToday = useSibhaTodayTotal();
  const misbahaDone = useMisbahaGoalDone();
  const close = () => sheet?.close();

  return (
    <DailyGoalsSheet note={t('dailyGoals.note')} onClose={close} title={t('dailyGoals.title')}>
      {/* The Discover tour's goals step (ADR 0053): setting a goal completes it. */}
      <DiscoverTipCard id="worship.goals" />
      <GoalsListCard>
        {noPlan ? (
          <GoalLinkRow
            onPress={() => router.push('/khatma' as Href)}
            subtitle={t('dailyGoals.wird')}
            testID="goal-start-khatma"
            title={t('dailyGoals.startKhatma')}
          />
        ) : (
          <ToggleRow
            onValueChange={(on) => commit(setWirdGoal(goals, on))}
            testID="goal-wird"
            title={t('dailyGoals.wird')}
            value={goals.wird}
          />
        )}
        {azkarAvailable
          ? sessions.map((session) => (
              <GoalRowWithBell
                key={session.id}
                onBellPress={() => router.push(azkarHref.reminders({ category: session.id }))}
                onValueChange={(on) => commit(setSessionGoal(goals, session.id, on))}
                testID={`goal-session-${session.id}`}
                title={session.title}
                value={goals.sessions.includes(session.id)}
              />
            ))
          : null}
        <ToggleRow
          onValueChange={(on) => commit(setMisbahaGoalOn(goals, on))}
          testID="goal-misbaha"
          title={t('dailyGoals.misbaha')}
          value={goals.misbahaTarget !== null}
        />
        {goals.misbahaTarget !== null ? (
          <StepperRow
            label={t('dailyGoals.misbahaCount')}
            max={MISBAHA_GOAL_MAX}
            min={MISBAHA_GOAL_MIN}
            onDecrease={() => commit(stepMisbahaGoal(goals, -1))}
            onIncrease={() => commit(stepMisbahaGoal(goals, 1))}
            testID="misbaha-target-stepper"
            value={goals.misbahaTarget ?? MISBAHA_GOAL_DEFAULT}
          />
        ) : null}
        {goals.misbahaTarget !== null && misbahaToday < goals.misbahaTarget ? (
          // Marked by hand for the person who counted outside the app: it adds no tap, and it goes away once taps reach the target.
          <ToggleRow
            onValueChange={(on) => setMisbahaGoalDone(on, new Date())}
            testID="goal-misbaha-done"
            title={t('dailyGoals.misbahaDone')}
            value={misbahaDone}
          />
        ) : null}
        <GoalLinkRow
          onPress={() => router.push('/sibha' as Href)}
          testID="goal-open-sibha"
          title={t('dailyGoals.openSibha')}
        />
        <DailyReminderRow />
        <RemindersEntryRow subtitle={t('dailyGoals.remindersHint')} testID="goal-reminders-hub" title={t('dailyGoals.reminders')} />
        <GoalLinkRow
          onPress={() => router.push('/salah' as Href)}
          testID="goal-prayer-notifications"
          title={t('dailyGoals.prayerNotifications')}
        />
      </GoalsListCard>
    </DailyGoalsSheet>
  );
}
