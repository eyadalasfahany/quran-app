import type { TFunction } from 'i18next';

import type { SqlExecutor } from '@/core/db/sql-executor';
import { formatNumber, type Locale } from '@/core/i18n';

import { listInstalledTafsirs } from '../data/tafsir';
import { getVerseByKey, getVerseRange } from '../data/verses';
import { loadTafsirPassage } from '../panels/panel-data';
import { tafsirDisplayName } from '../panels/panel-text';
import { loadGroupTafsirPassage } from '../panels/riwayah-panel-data';

/**
 * The installed, selected tafsir for one ayah, ready to share. Null when none is chosen, the pack is not
 * installed, or this ayah has no passage in it. The ayah string is not modified.
 */
export type TafsirShare = {
  name: string;
  message: string;
};

/** The passage as text: tags become breaks, entities become their characters, the words stay as stored. */
export function tafsirPlainText(html: string): string {
  const withBreaks = html.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|h[1-6]|li|blockquote)>/gi, '\n');
  const stripped = withBreaks.replace(/<[^>]+>/g, '');
  return decodeEntities(stripped).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * The ayah share text, then the tafsir's name, the range the passage covers, and the passage.
 * `ayahText` is placed first, unchanged.
 */
export function ayahShareWithTafsir(ayahText: string, tafsirName: string, coverage: string, tafsirText: string): string {
  return `${ayahText}\n\n${tafsirName}\n${coverage}\n${tafsirText}`;
}

export function loadSelectedTafsirShare(
  db: SqlExecutor,
  input: {
    t: TFunction;
    locale: Locale;
    tafsirId: number;
    verseId: number;
    verseKey: string | null;
    verseNumber: number;
    ayahText: string;
    fallbackName: string;
    /** The Hafs keys of a riwayah group of several ayahs: its tafsir is shared, one passage after the other (ADR 0100). */
    hafsKeys?: readonly string[];
  },
): TafsirShare | null {
  const installed = listInstalledTafsirs(db).find((row) => row.resourceId === input.tafsirId);
  if (installed === undefined) {
    return null;
  }
  const hafsKeys = input.hafsKeys ?? [];
  // A riwayah group of several Hafs ayahs shares every one of their tafsirs (ADR 0100); one ayah shares its own.
  const groupVerses = hafsKeys.length > 1 ? hafsKeys.flatMap((key) => getVerseByKey(db, key) ?? []) : [];
  const verse = input.verseKey === null ? getVerseRange(db, input.verseId, input.verseId)[0] : getVerseByKey(db, input.verseKey);
  if (groupVerses.length === 0 && verse === undefined) {
    return null;
  }
  const passage =
    groupVerses.length > 0
      ? loadGroupTafsirPassage(db, input.tafsirId, groupVerses)
      : verse === undefined
        ? null
        : loadTafsirPassage(db, input.tafsirId, verse);
  if (passage === null) {
    return null;
  }
  const text = tafsirPlainText(passage.html);
  if (text === '') {
    return null;
  }
  const name = tafsirDisplayName(installed, input.locale, input.fallbackName);
  const coverage =
    passage.coverage === null
      ? input.t('reader.tafsir.coverageOne', { ayah: formatNumber(input.verseNumber, input.locale) })
      : input.t('reader.tafsir.coverage', {
          from: formatNumber(passage.coverage.from, input.locale),
          to: formatNumber(passage.coverage.to, input.locale),
        });
  return { name, message: ayahShareWithTafsir(input.ayahText, name, coverage, text) };
}

function decodeEntities(value: string): string {
  return value
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");
}
