import { normalizeHadithForSearch } from '@/core/text/normalizeHadithForSearch';

/** The search text of a query, normalised the way `text_search` is (the app's Arabic search normaliser). */
export function normalizeQuizQuery(query: string): string {
  return normalizeHadithForSearch(query).trim();
}

/** True when the query is empty or every part of it is in the question's normalised text. */
export function matchesQuizQuery(textSearch: string, normalizedQuery: string): boolean {
  return normalizedQuery === '' || textSearch.includes(normalizedQuery);
}
