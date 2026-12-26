import { useEffect, useMemo, useState } from 'react';

import { openContentDb } from '@/core/db/content/open';
import { useCatalogVersion } from '@/core/sync/catalog-version';
import { createLatestGate } from '@/features/search/all/latestGate';

import { queryTokens, type HadithSearchResultHit } from '../data';
import { loadHadithHits, readHadithPage } from '../data/search';

export type HadithSearchResult = {
  hits: HadithSearchResultHit[];
  hasMore: boolean;
  /** Every match for the query and scope, across all pages. */
  total: number;
  /** False for an empty, spaces-only or punctuation-only query: the screen shows its idle state. */
  hasTokens: boolean;
  /** True while the newest query has not answered yet: «no results» waits for it. The last results stay meanwhile. */
  pending: boolean;
};

type Page = Pick<HadithSearchResult, 'hits' | 'hasMore' | 'total'>;

const EMPTY_PAGE: Page = { hits: [], hasMore: false, total: 0 };

// One query at a time: while one runs, only the newest waits (ADR 0159 §4).
const gate = createLatestGate<Page>();

/**
 * Searches the installed hadith collections for the query, off the JS thread, so typing never waits on it (ADR 0159 §4).
 * `scope` is one slug or null (all installed). `limit` is the number of hits to load (a page grows it by
 * HADITH_SEARCH_PAGE_SIZE). A failed read shows no results.
 */
export function useHadithSearch({
  query,
  scope,
  limit,
}: {
  query: string;
  scope: string | null;
  limit: number;
}): HadithSearchResult {
  const revision = useCatalogVersion((state) => state.version);
  const hasTokens = useMemo(() => queryTokens(query).length > 0, [query]);
  const wanted = `${revision}|${scope ?? ''}|${limit}|${query}`;
  const [answer, setAnswer] = useState<{ key: string; page: Page }>({ key: '', page: EMPTY_PAGE });

  useEffect(() => {
    if (!hasTokens) {
      return undefined;
    }
    let current = true;
    gate(
      async () => {
        const { executor } = openContentDb();
        const { rows, hasMore, total } = await readHadithPage(executor, query, {
          limit,
          slugs: scope === null ? undefined : [scope],
        });
        return { hasMore, hits: current ? loadHadithHits(executor, rows, query) : [], total };
      },
      () => current,
    )
      .catch(() => EMPTY_PAGE)
      .then((page) => {
        if (current && page !== undefined) {
          setAnswer({ key: wanted, page });
        }
      });
    return () => {
      current = false;
    };
  }, [hasTokens, limit, query, scope, wanted]);

  return useMemo(
    () => (hasTokens ? { ...answer.page, hasTokens, pending: answer.key !== wanted } : { ...EMPTY_PAGE, hasTokens, pending: false }),
    [answer, hasTokens, wanted],
  );
}
