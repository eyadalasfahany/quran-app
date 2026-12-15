import { useCallback, useMemo } from 'react';

import { useLocale } from '@/core/i18n/useLocale';
import { toLocalDateString } from '@/features/khatma/data/plan';
import { pagesGoalOn } from '@/features/daily-goals/data/goals';
import { useDailyGoals } from '@/features/daily-goals/hooks/useDailyGoals';

import { currentStreak, goalDaysInLast, longestStreak, periodSummary, weekDays } from '../data/stats';
import { firstDayOfWeek } from '../data/week-start';
import { useReadingDays } from '../data/hooks';
import type { Period, PeriodSummary, WeekDay } from '../data/types';

export type ReadingStats = {
  /** Any day with pages read. The stats page and the Home card show only then (ADR 0116 §7–8). */
  hasData: boolean;
  today: string;
  target: number;
  todayPages: number;
  streak: number;
  longest: number;
  goalDays30: number;
  weekDays: WeekDay[];
  weekStart: number;
  summary: (period: Period) => PeriodSummary;
};

/**
 * Everything the reading statistics need, from the live day rows and the daily page goal (ADR 0116). The date is read at
 * render, so the figures move on at midnight with the next render.
 */
export function useReadingStats(): ReadingStats {
  const days = useReadingDays();
  const { goals } = useDailyGoals();
  const locale = useLocale();
  // Today's goal, for the ring, the label and the chart line. Each past day is judged by the goal in force that day.
  const target = goals.pagesTarget;
  const targetOn = useCallback((date: string) => pagesGoalOn(goals, date), [goals]);
  const today = toLocalDateString(new Date());
  const weekStart = firstDayOfWeek(locale);

  const hasData = useMemo(() => days.some((day) => day.pages > 0), [days]);
  const todayPages = useMemo(() => days.find((day) => day.date === today)?.pages ?? 0, [days, today]);
  const streak = useMemo(() => currentStreak(days, today, targetOn), [days, today, targetOn]);
  const longest = useMemo(() => longestStreak(days, targetOn), [days, targetOn]);
  const goalDays30 = useMemo(() => goalDaysInLast(days, today, targetOn, 30), [days, today, targetOn]);
  const week = useMemo(() => weekDays(days, today, targetOn, weekStart), [days, today, targetOn, weekStart]);
  const summary = useCallback(
    (period: Period) => periodSummary(days, today, period, weekStart),
    [days, today, weekStart],
  );

  return {
    hasData,
    today,
    target,
    todayPages,
    streak,
    longest,
    goalDays30,
    weekDays: week,
    weekStart,
    summary,
  };
}
