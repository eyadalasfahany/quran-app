import { wordForms } from './wordForms';

/** A quoted FTS5 prefix term: the forms of one word as an OR group, with the quote escaped. */
function termFor(token: string): string {
  const forms = wordForms(token).map((form) => `"${form.replace(/"/gu, '""')}"*`);
  return forms.length === 1 ? forms[0] ?? '' : `(${forms.join(' OR ')})`;
}

/** The FTS5 MATCH string: every token, in any of its word forms (ADR 0159 §3), joined with AND. */
export function buildFtsMatch(tokens: readonly string[]): string | null {
  const terms = tokens
    .map((token) => token.trim())
    .filter((token) => token.length > 0)
    .map(termFor);
  return terms.length === 0 ? null : terms.join(' AND ');
}

/** The words exactly as typed, without the attached-letter forms: each as a whole word, or (`prefix`) as a word's start. */
function typedMatch(tokens: readonly string[], prefix: boolean): string {
  return tokens
    .map((token) => token.trim())
    .filter((token) => token.length > 0)
    .map((token) => `"${token.replace(/"/gu, '""')}"${prefix ? '*' : ''}`)
    .join(' AND ');
}

/** The values `rankedHitsSql` binds, in its order, or null when the query has no word. */
export function rankedMatches(tokens: readonly string[]): [string, string, string] | null {
  const wide = buildFtsMatch(tokens);
  return wide === null ? null : [typedMatch(tokens, false), typedMatch(tokens, true), wide];
}

/**
 * The rows of an FTS5 table that match, with their rank: `tier` 0 has the whole words as typed, 1 has words that start
 * with them, 2 only matches behind an attached letter (ADR 0159 §3); within a tier, bm25 `score`. Without the tiers «الحمد لله» ranked
 * «والحمد لله» above 1:2, and «الحج» ranked «الحجر» above «الحج». `table` and `scope` are fixed SQL from the caller, never typed text.
 */
export function rankedHitsSql(table: 'search_quran' | 'search_hadith', scope = '1 = 1'): string {
  const matching = `rowid IN (SELECT rowid FROM ${table} WHERE ${table} MATCH ?)`;
  return `SELECT rowid AS id, CASE WHEN ${matching} THEN 0 WHEN ${matching} THEN 1 ELSE 2 END AS tier, bm25(${table}) AS score
    FROM ${table} WHERE ${table} MATCH ? AND ${scope}`;
}
