import { normalizeForSearch } from '@/core/text/normalizeForSearch';

import type { SearchFilter } from './searchFilter';

const WESTERN_VERSE = /^([1-9]\d{0,2}):([1-9]\d{0,3})$/;
const WESTERN_NUMBER = /^([1-9]\d{0,2})$/;
const WESTERN_PLACE = /^([^\d\s]+)\s*([1-9]\d{0,2})$/u;

type Place = Exclude<SearchFilter, 'all'>;

// The type words, Arabic and English. Both sides go through normalizeForSearch, so «الجزء» and «جزء» match.
const PLACE_WORDS: readonly (readonly [string, Place])[] = [
  ['سورة', 'surah'],
  ['جزء', 'juz'],
  ['حزب', 'hizb'],
  ['ربع', 'rub'],
  ['آية', 'ayah'],
  ['surah', 'surah'],
  ['juz', 'juz'],
  ['hizb', 'hizb'],
  ['rub', 'rub'],
  ['ayah', 'ayah'],
];

const PLACE_BY_WORD = new Map(PLACE_WORDS.map(([word, place]) => [placeWordKey(word), place]));

export type ParsedQuery =
  | { kind: 'empty' }
  | { kind: 'verse'; verseKey: string }
  | { kind: 'number'; n: number }
  | { kind: 'place'; place: Place; n: number }
  | { kind: 'text'; tokens: string[]; normalized: string };

export function parseQuery(raw: string): ParsedQuery {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { kind: 'empty' };
  }

  const western = toWesternDigits(trimmed);
  const verseMatch = WESTERN_VERSE.exec(western);
  if (verseMatch !== null) {
    const chapter = Number(verseMatch[1]);
    const ayah = Number(verseMatch[2]);
    if (chapter >= 1 && chapter <= 114 && ayah >= 1) {
      return { kind: 'verse', verseKey: `${chapter}:${ayah}` };
    }
  }

  const numberMatch = WESTERN_NUMBER.exec(western);
  if (numberMatch !== null) {
    return { kind: 'number', n: Number(numberMatch[1]) };
  }

  const placeMatch = WESTERN_PLACE.exec(western);
  if (placeMatch !== null) {
    const place = PLACE_BY_WORD.get(placeWordKey(placeMatch[1] ?? ''));
    if (place !== undefined) {
      return { kind: 'place', place, n: Number(placeMatch[2]) };
    }
  }

  const normalized = normalizeForSearch(western);
  const tokens = normalized.length === 0 ? [] : normalized.split(' ').filter((token) => token.length > 0);
  if (tokens.length === 0) {
    return { kind: 'empty' };
  }

  return { kind: 'text', tokens, normalized };
}

function placeWordKey(word: string): string {
  const normalized = normalizeForSearch(word.trim()).toLowerCase();
  return normalized.startsWith('ال') ? normalized.slice(2) : normalized;
}

function toWesternDigits(value: string): string {
  return value.replace(/[\u0660-\u0669]/gu, (digit) => String(digit.charCodeAt(0) - 0x0660));
}
