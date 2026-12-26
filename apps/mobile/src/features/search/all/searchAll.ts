import type { Href } from 'expo-router';

import type { ChapterRecord } from '@/features/reader/data/chapters';
import type { WordRecord } from '@/features/reader/data/words';
import type { VerseRecord } from '@/features/reader/data/verses';
import type { PlaceResult } from '@/features/search/searchQuran';

import type { WordSnippet } from './snippet';

/** The sections of «الكل», in their fixed order (ADR 0159 §1). */
export const SEARCH_ALL_GROUPS = [
  'places',
  'pages',
  'quran',
  'hadith',
  'guides',
  'azkar',
  'duas',
  'names',
  'seerah',
] as const;

export type SearchAllGroupId = (typeof SEARCH_ALL_GROUPS)[number];

/** Rows a section shows, and rows it asks for: one more, so «عرض الكل» knows there is more. */
export const GROUP_ROWS = 3;
export const GROUP_FETCH = GROUP_ROWS + 1;

export type SearchAllHit =
  | { kind: 'surah'; key: string; chapter: ChapterRecord }
  | { kind: 'places'; key: string; places: PlaceResult[] }
  | { kind: 'verse'; key: string; verse: VerseRecord; chapter: ChapterRecord; words: WordRecord[]; highlightedPositions: number[] }
  | {
      kind: 'text';
      key: string;
      /** The muted line above the text, when the row has one: a collection and number, a booklet's author, a guide. */
      caption?: string;
      snippet: WordSnippet;
      /** True when the snippet is Arabic source text (its direction is kept); false for a localised string. */
      arabic: boolean;
      href: Href;
    };

export type SearchAllGroup = {
  id: SearchAllGroupId;
  /** At most `GROUP_ROWS` rows. */
  hits: SearchAllHit[];
  /** True when the section has more than the rows shown. */
  more: boolean;
};

/** One section's search. It may return more than one group (the Quran search fills two). */
export type GroupTask = {
  id: SearchAllGroupId;
  /** Runs off the JS thread: started first, and nothing waits for it (the hadith query). */
  background?: boolean;
  run: () => SearchAllGroup[] | Promise<SearchAllGroup[]>;
};

/** Gives the UI thread a turn between sections. */
export function yieldToUi(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/** A section's group from its rows: the first `GROUP_ROWS`, and `more` when it had more. Empty when there is no row. */
export function groupOf(id: SearchAllGroupId, hits: readonly SearchAllHit[]): SearchAllGroup[] {
  if (hits.length === 0) {
    return [];
  }
  return [{ id, hits: hits.slice(0, GROUP_ROWS), more: hits.length > GROUP_ROWS }];
}

/** How long the first sections wait for each other, so a quick search is drawn once instead of growing row by row. */
export const FIRST_PAINT_HOLD_MS = 120;

/**
 * Runs the sections (ADR 0159 §5). The background ones start at once and hold nothing up; the others run one after
 * another, with a turn for the UI thread before each. `publish` gets every group so far in the fixed order. The first
 * publish waits until every section has answered or `holdMs` has passed, whichever is first; later answers publish as
 * they come. `finished` is true on the last one. A section that throws is left out. A run stops as soon as `isCurrent`
 * turns false (a newer query has started), and then publishes nothing more.
 */
export async function runSearchAll(
  tasks: readonly GroupTask[],
  {
    isCurrent,
    publish,
    yieldTurn = yieldToUi,
    holdMs = FIRST_PAINT_HOLD_MS,
  }: {
    isCurrent: () => boolean;
    publish: (groups: SearchAllGroup[], finished: boolean) => void;
    yieldTurn?: () => Promise<void>;
    holdMs?: number;
  },
): Promise<void> {
  const arrived = new Map<SearchAllGroupId, SearchAllGroup>();
  let held = holdMs > 0;
  const show = (finished: boolean) => {
    if (isCurrent()) {
      publish(
        SEARCH_ALL_GROUPS.flatMap((id) => {
          const group = arrived.get(id);
          return group === undefined ? [] : [group];
        }),
        finished,
      );
    }
  };
  const timer = held
    ? setTimeout(() => {
        held = false;
        if (arrived.size > 0) {
          show(false);
        }
      }, holdMs)
    : undefined;

  const answer = async (task: GroupTask) => {
    await yieldTurn();
    if (!isCurrent()) {
      return;
    }
    let groups: SearchAllGroup[] = [];
    try {
      groups = await task.run();
    } catch {
      groups = [];
    }
    for (const group of groups) {
      arrived.set(group.id, group);
    }
    if (groups.length > 0 && !held) {
      show(false);
    }
  };

  const background = tasks.filter((task) => task.background === true).map(answer);
  for (const task of tasks) {
    if (!isCurrent()) {
      break;
    }
    if (task.background !== true) {
      await answer(task);
    }
  }
  await Promise.all(background);

  clearTimeout(timer);
  show(true);
}
