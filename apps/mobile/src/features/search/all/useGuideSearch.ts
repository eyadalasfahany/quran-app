import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useLocale } from '@/core/i18n';

import { ensureGuideIndex } from './guideIndex';
import { searchGuides, type GuideSearchHit } from './guideSearch';
import { queryWords } from './normalizedText';

/** The most hits the Hajj and Umrah scope lists (ADR 0159 §1). */
export const GUIDES_SCOPE_LIMIT = 50;

export type GuideSearchState = {
  hits: GuideSearchHit[];
  /** False until the guide index is ready (it is built in slices after the screen opens). */
  ready: boolean;
};

/**
 * The guides and booklets that match the query, for the Hajj and Umrah scope (ADR 0159 §1). Waits for the index, which is
 * built once per language; a query that is replaced is not published.
 */
export function useGuideSearch(query: string, enabled: boolean): GuideSearchState {
  const { t } = useTranslation();
  const locale = useLocale();
  const [state, setState] = useState<GuideSearchState>({ hits: [], ready: false });

  useEffect(() => {
    const tokens = queryWords(query);
    if (!enabled || tokens.length === 0) {
      // Clearing the hits is the sync with the input that the effect is for.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setState({ hits: [], ready: false });
      return undefined;
    }
    let cancelled = false;
    ensureGuideIndex(locale, (key) => t(key as never))
      .then((index) => {
        if (!cancelled) {
          setState({ hits: searchGuides(index, tokens, GUIDES_SCOPE_LIMIT), ready: true });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setState({ hits: [], ready: true });
        }
      });
    return () => {
      cancelled = true;
    };
    // `t` changes with the language, which `locale` already tracks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, enabled, locale]);

  return state;
}
