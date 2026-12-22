import type { SqlExecutor } from '@/core/db/sql-executor';

import type { KhatmaLog, KhatmaPlan } from './data/model';
import { planProgress, type PlanProgress } from './data/plan';
import { resolvePlanBounds, type PlanBounds } from './plan-bounds';

/** One active khatma with everything a screen shows about it today (ADR 0130). */
export type KhatmaView = {
  plan: KhatmaPlan;
  logs: KhatmaLog[];
  bounds: PlanBounds;
  progress: PlanProgress;
  /** Starts after today: it asks for nothing yet. */
  upcoming: boolean;
  doneToday: boolean;
};

/** Views in the order of `plans`. A plan whose range does not resolve against the content is left out. */
export function khatmaViews(input: {
  executor: SqlExecutor;
  plans: readonly KhatmaPlan[];
  logs: readonly KhatmaLog[];
  today: string;
}): KhatmaView[] {
  return input.plans.flatMap((plan) => {
    const bounds = resolvePlanBounds(input.executor, plan.startVerseId, plan.endVerseId);
    if (bounds === null) {
      return [];
    }
    const logs = input.logs.filter((log) => log.planId === plan.id);
    const progress = planProgress(plan, logs, input.today, bounds.pagesTotal);
    const upcoming = input.today < plan.startDate;
    return [
      { plan, logs, bounds, progress, upcoming, doneToday: !upcoming && progress.pagesToday >= progress.todayTarget },
    ];
  });
}

/** The khatma that leads on Home, the widget, Menu and Settings: the oldest one unfinished today, else the oldest started. */
export function leadingKhatma(views: readonly KhatmaView[]): KhatmaView | null {
  const started = views.filter((view) => !view.upcoming);
  return started.find((view) => !view.doneToday) ?? started[0] ?? null;
}
