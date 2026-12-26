import { normalizeForSearch } from '@/core/text/normalizeForSearch';

import type { WordRecord } from '@/features/reader/data/words';

import { wordForms } from './wordForms';

export function matchedWordPositions(words: WordRecord[], tokens: readonly string[]): number[] {
  if (tokens.length === 0) {
    return [];
  }

  const forms = [...new Set(tokens.filter((token) => token.length > 0).flatMap((token) => wordForms(token)))];
  const positions = new Set<number>();

  for (const word of words) {
    if (word.charType !== 'word') {
      continue;
    }
    const normalized = normalizeForSearch(word.textImlaei);
    if (forms.some((form) => normalized.startsWith(form))) {
      positions.add(word.position);
    }
  }

  return [...positions].sort((a, b) => a - b);
}
