import { leadingKhatma, type KhatmaView } from '@/features/khatma/khatma-views';

/** The leading khatma's position today, and how many khatmas are started, for Home, the widgets, Menu and Settings. */
export type HomeWird = {
  planId: string;
  /** The plan's stored name; null when it has none. */
  name: string | null;
  dayIndex: number;
  durationDays: number;
  pagesRead: number;
  pagesTotal: number;
  /** Pages logged today. */
  pagesToday: number;
  /** Today's target: what the plan asks for from today on. */
  todayTarget: number;
  /** Started khatmas (upcoming ones do not count). */
  startedCount: number;
  /** Started khatmas whose today is done. */
  doneCount: number;
};

/** The wird of the leading khatma (ADR 0130). Null when no khatma is started. */
export function homeWirdFor(views: readonly KhatmaView[]): HomeWird | null {
  const lead = leadingKhatma(views);
  if (lead === null) {
    return null;
  }
  const started = views.filter((view) => !view.upcoming);
  const { plan, progress } = lead;
  return {
    dayIndex: progress.dayIndex,
    doneCount: started.filter((view) => view.doneToday).length,
    durationDays: plan.durationDays,
    name: plan.name,
    pagesRead: progress.pagesRead,
    pagesToday: progress.pagesToday,
    pagesTotal: lead.bounds.pagesTotal,
    planId: plan.id,
    startedCount: started.length,
    todayTarget: progress.todayTarget,
  };
}
