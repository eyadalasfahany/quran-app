import type { KhatmaLog, KhatmaPlan } from './data/model';

export type KhatmaMarkOption = { plan: KhatmaPlan; markerVerseId: number | null };

type CandidatePlan = Pick<KhatmaPlan, 'status' | 'startDate' | 'startVerseId' | 'endVerseId'>;

/** Active khatmas that have started and whose range contains the ayah (ADR 0130 item 7). */
export function markCandidates<P extends CandidatePlan>(plans: readonly P[], verseId: number, today: string): P[] {
  return plans.filter(
    (plan) =>
      plan.status === 'active' &&
      plan.startDate <= today &&
      plan.startVerseId <= verseId &&
      verseId <= plan.endVerseId,
  );
}

/** The furthest ayah each khatma has logged: its marker. */
export function markerVerseIds(logs: readonly Pick<KhatmaLog, 'planId' | 'lastVerseId'>[]): Map<string, number> {
  const markers = new Map<string, number>();
  for (const log of logs) {
    markers.set(log.planId, Math.max(markers.get(log.planId) ?? 0, log.lastVerseId));
  }
  return markers;
}

/**
 * Where a tap on the khatma tile marks: the khatma the reader was opened from when it is a candidate, else the only
 * candidate, else 'pick' (the chooser opens). Null when there is no candidate, so the tile is hidden.
 */
export function markTarget(options: readonly KhatmaMarkOption[], openedFromPlanId: string | null): KhatmaPlan | 'pick' | null {
  const opened = options.find((option) => option.plan.id === openedFromPlanId);
  if (opened !== undefined) {
    return opened.plan;
  }
  if (options.length === 0) {
    return null;
  }
  return options.length === 1 ? (options[0]?.plan ?? null) : 'pick';
}

/** The khatma the reader's marker follows: the one it was opened from, else the oldest started active khatma. */
export function readerMarkPlan<P extends CandidatePlan & { id: string }>(
  plans: readonly P[],
  openedFromPlanId: string | null,
  today: string,
): P | null {
  return (
    plans.find((plan) => plan.id === openedFromPlanId) ??
    plans.find((plan) => plan.status === 'active' && plan.startDate <= today) ??
    null
  );
}
