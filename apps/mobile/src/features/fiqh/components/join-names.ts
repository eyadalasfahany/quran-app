// Joins a list of names in the reader's language: «a، b و c» in Arabic, «a, b and c» in English (ADR 0127).
// The separator and the last join come from the i18n files; nothing here is a literal word.

/** The two keys the join reads. Passed in (the screen's `t`), so the helper stays a pure function. */
export type JoinKey = 'fiqh.opening.listSeparator' | 'fiqh.opening.listLast';
export type Translate = (key: JoinKey) => string;

export function joinNames(names: string[], t: Translate): string {
  if (names.length <= 1) {
    return names[0] ?? '';
  }
  const separator = t('fiqh.opening.listSeparator');
  const last = t('fiqh.opening.listLast');
  const head = names.slice(0, -1).join(separator);
  return `${head}${last}${names[names.length - 1]}`;
}
