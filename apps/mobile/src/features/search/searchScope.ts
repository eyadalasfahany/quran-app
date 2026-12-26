/** The search scopes (ADR 0159): «الكل» first and the session's default; the guides search is the last chip. */
export type SearchScope = 'all' | 'quran' | 'hadith' | 'azkar' | 'duas' | 'guides';

let sessionScope: SearchScope = 'all';

export function readSessionSearchScope(): SearchScope {
  return sessionScope;
}

export function rememberSessionSearchScope(scope: SearchScope): void {
  sessionScope = scope;
}
