import type { SeerahEvent } from '../types';

/** A run of consecutive events (in book order) under one of the book's sections. */
export type ListSectionRun = { sectionId: string; events: SeerahEvent[] };

/**
 * The list view's structure: every event in book order, split into runs of consecutive events that share a section, so
 * each run sits under its book heading. A section that comes back after another one starts a new run.
 */
export function groupEventsBySection(events: readonly SeerahEvent[]): ListSectionRun[] {
  const runs: ListSectionRun[] = [];
  for (const event of [...events].sort((a, b) => a.position - b.position)) {
    const last = runs.at(-1);
    if (last?.sectionId === event.sectionId) {
      last.events.push(event);
    } else {
      runs.push({ sectionId: event.sectionId, events: [event] });
    }
  }
  return runs;
}

export type Neighbours = { previous: SeerahEvent | null; next: SeerahEvent | null; index: number; total: number };

/** The event page's previous and next, in book order (an event in the «غير محدد» bucket sits between its book neighbours). */
export function neighbours(events: readonly SeerahEvent[], id: string): Neighbours {
  const ordered = [...events].sort((a, b) => a.position - b.position);
  const index = ordered.findIndex((event) => event.id === id);
  return {
    previous: index > 0 ? (ordered[index - 1] ?? null) : null,
    next: index >= 0 && index < ordered.length - 1 ? (ordered[index + 1] ?? null) : null,
    index: index + 1,
    total: ordered.length,
  };
}
