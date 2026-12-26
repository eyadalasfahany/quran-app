import type { Href } from 'expo-router';
import { memo } from 'react';

import { useSearchAll } from '../all/useSearchAll';
import type { SearchScope } from '../searchScope';

import { SearchAllResults } from './SearchAllResults';
import { SearchMessage } from './SearchMessage';

/**
 * «الكل» with its query: the sections of the debounced query, or the «no results» line when nothing matched (ADR 0159 §1).
 * Memoised, so a keystroke that does not change the debounced query draws nothing. Composition only.
 */
export const SearchAllPanel = memo(function SearchAllPanel({
  query,
  enabled,
  noResults,
  onOpen,
  onShowAll,
}: {
  query: string;
  enabled: boolean;
  noResults: string;
  onOpen: (href: Href) => void;
  onShowAll: (scope: SearchScope) => void;
}) {
  const { groups, pending } = useSearchAll(query, enabled);

  if (groups.length > 0) {
    return <SearchAllResults groups={groups} onOpen={onOpen} onShowAll={onShowAll} />;
  }
  if (!pending && enabled && query.trim().length > 0) {
    return <SearchMessage message={noResults} testID="search-all-no-results" />;
  }
  return null;
});
