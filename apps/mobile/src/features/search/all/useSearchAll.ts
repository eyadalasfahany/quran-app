import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { openContentDb } from '@/core/db/content/open';
import type { SqlExecutor } from '@/core/db/sql-executor';
import { useLocale } from '@/core/i18n';
import { useAzkarAvailable } from '@/features/azkar/data/hooks';
import { useDuasAvailable } from '@/features/duas/data/hooks';
import { useHadithAvailable } from '@/features/hadith/hooks/hooks';
import { readHadithHitRows, type HitRow } from '@/features/hadith/data/search';
import { useNamesAvailable } from '@/features/names/data/hooks';
import { useListenHref } from '@/core/layout/useListenInTabBar';
import { useSeerahAvailable } from '@/features/seerah/hooks/hooks';

import { ensureGuideIndex } from './guideIndex';
import { createLatestGate } from './latestGate';
import { buildSearchAllTasks } from './searchAllTasks';
import { runSearchAll, type SearchAllGroup } from './searchAll';

export type SearchAllState = {
  groups: SearchAllGroup[];
  /** True until every section has answered (a «no results» line shows only when this is false and there are no groups). */
  pending: boolean;
};

const EMPTY: SearchAllState = { groups: [], pending: false };

// One hadith query at a time, app-wide: a newer one waits, and an older waiting one is dropped (ADR 0159 §5).
const hadithGate = createLatestGate<HitRow[]>();

function readExecutor(): SqlExecutor | null {
  try {
    return openContentDb().executor;
  } catch {
    return null;
  }
}

/**
 * «الكل»: the sections of one query, as they answer (ADR 0159 §5). `query` is the debounced text, so typing never re-runs
 * it. The previous results stay until the first section of the new query answers. A stale query's sections are not run.
 * The guide index is started once the screen is open, after the interactions.
 */
export function useSearchAll(query: string, enabled: boolean): SearchAllState {
  const { t } = useTranslation();
  const locale = useLocale();
  const listenHref = useListenHref();
  const available = {
    hadith: useHadithAvailable(),
    azkar: useAzkarAvailable(),
    duas: useDuasAvailable(),
    names: useNamesAvailable(),
    seerah: useSeerahAvailable(),
  };
  const [state, setState] = useState<SearchAllState>(EMPTY);
  const runId = useRef(0);
  const translate = (key: string): string => t(key as never);

  useEffect(() => {
    // One timer tick after the screen mounts: react-native has no InteractionManager, so the app defers work this way.
    const timer = setTimeout(() => {
      ensureGuideIndex(locale, translate).catch(() => undefined);
    }, 0);
    return () => clearTimeout(timer);
    // The index is per language; `translate` changes with it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locale]);

  const availability = `${available.hadith}${available.azkar}${available.duas}${available.names}${available.seerah}`;

  useEffect(() => {
    runId.current += 1;
    const run = runId.current;
    const isCurrent = () => runId.current === run;

    if (!enabled || query.trim().length === 0) {
      // Clearing the results is the sync with the input that the effect is for.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setState(EMPTY);
      return undefined;
    }

    setState((previous) => ({ groups: previous.groups, pending: true }));
    const tasks = buildSearchAllTasks({
      query,
      locale,
      t,
      executor: readExecutor(),
      available,
      listenHref,
      guideIndex: () => ensureGuideIndex(locale, translate),
      hadithGate,
      readHadithRows: readHadithHitRows,
      isCurrent,
    });

    runSearchAll(tasks, {
      isCurrent,
      publish: (groups, finished) => setState({ groups, pending: !finished }),
    }).catch(() => {
      if (isCurrent()) {
        setState((previous) => ({ groups: previous.groups, pending: false }));
      }
    });

    return () => {
      if (runId.current === run) {
        runId.current += 1;
      }
    };
    // `available` is summarised in `availability`; `translate` follows the locale and `t`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, enabled, locale, listenHref, availability, t]);

  return state;
}
