import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

import type { SqlExecutor } from '@/core/db/sql-executor';
import { importSeedIfNeeded } from '@/core/db/content/seed';

import { applyContentMigrations } from '../../../jest/apply-content-migrations';
import { openNodeSqlite } from '../../../jest/node-sqlite-executor';
import { getWords } from '@/features/reader/data/words';

import { matchedWordPositions } from './highlight';
import { parseQuery } from './parseQuery';
import { searchQuran } from './searchQuran';

const migrationsDir = join(process.cwd(), 'src/core/db/content/migrations');
const seedScript = join(process.cwd(), 'scripts/build-content-seed.mjs');

jest.setTimeout(120_000);

let executor: SqlExecutor;
let directory: string;
let seedPath: string;

beforeAll(async () => {
  directory = mkdtempSync(join(tmpdir(), 'search-quran-'));
  seedPath = join(directory, 'tanzil-seed.db');
  execFileSync(process.execPath, [seedScript, seedPath], { cwd: process.cwd() });

  const opened = openNodeSqlite(':memory:');
  executor = opened.executor;
  applyContentMigrations(executor, migrationsDir);
  await importSeedIfNeeded(executor, { path: () => seedPath });
});

afterAll(() => {
  rmSync(directory, { force: true, recursive: true });
});

describe('searchQuran', () => {
  it('finds 1:2 first for «الحمد لله»', () => {
    const page = searchQuran(executor, 'الحمد لله');
    const firstVerse = page.results.find((result) => result.kind === 'verse');
    expect(firstVerse?.kind).toBe('verse');
    if (firstVerse?.kind === 'verse') {
      expect(firstVerse.verse.verseKey).toBe('1:2');
    }
  });

  it('finds 1:2 for «العالمين» (Imla\'i regression)', () => {
    const page = searchQuran(executor, 'العالمين');
    const hit = page.results.find((result) => result.kind === 'verse' && result.verse.verseKey === '1:2');
    expect(hit).toBeDefined();
  });

  it('resolves 2:255 and ٢:٢٥٥', () => {
    const western = searchQuran(executor, '2:255');
    expect(western.results).toHaveLength(1);
    expect(western.results[0]?.kind).toBe('verse');
    if (western.results[0]?.kind === 'verse') {
      expect(western.results[0].verse.verseKey).toBe('2:255');
    }

    const eastern = parseQuery('٢:٢٥٥');
    expect(eastern).toEqual({ kind: 'verse', verseKey: '2:255' });
  });

  it('finds surah 2 for «البقرة»', () => {
    const page = searchQuran(executor, 'البقرة');
    const surah = page.results.find((result) => result.kind === 'surah' && result.chapter.id === 2);
    expect(surah).toBeDefined();
  });

  it('highlights the matched word positions for 1:2', () => {
    const page = searchQuran(executor, 'الحمد لله');
    const hit = page.results.find((result) => result.kind === 'verse' && result.verse.verseKey === '1:2');
    expect(hit?.kind).toBe('verse');
    if (hit?.kind !== 'verse') {
      return;
    }
    const words = getWords(executor, hit.verse.id);
    expect(hit.highlightedPositions).toEqual(matchedWordPositions(words, ['الحمد', 'لله']));
    expect(hit.highlightedPositions.length).toBeGreaterThanOrEqual(2);
  });

  it('completes a three-letter query in under 150 ms', () => {
    const started = Date.now();
    searchQuran(executor, 'الرح');
    const elapsed = Date.now() - started;
    expect(elapsed).toBeLessThan(150);
    process.stdout.write(`\nsearch timing (الرح): ${elapsed.toFixed(1)} ms\n`);
  });
});

type Result = ReturnType<typeof searchQuran>['results'][number];
const isVerse = (result: Result) => result.kind === 'verse';
const isHeading = (result: Result): result is Extract<Result, { kind: 'heading' }> => result.kind === 'heading';
const verseKeysOf = (results: Result[]) => results.flatMap((result) => (result.kind === 'verse' ? [result.verse.verseKey] : []));

describe('searchQuran numbers and places', () => {
  it('٥ under All: the four divisions, then the ayah heading, then the ayahs in order', () => {
    const page = searchQuran(executor, '٥');
    const [places, heading, ...rest] = page.results;
    expect(places?.kind).toBe('places');
    if (places?.kind !== 'places') {
      return;
    }
    expect(places.places.map((place) => place.place)).toEqual(['surah', 'juz', 'hizb', 'rub']);
    const byPlace = Object.fromEntries(places.places.map((place) => [place.place, place]));
    expect(byPlace.surah?.chapter.id).toBe(5);
    expect(byPlace.juz?.verse.verseKey).toBe('4:24');
    expect(byPlace.juz?.verse.page).toBe(82);
    expect(byPlace.hizb?.verse.verseKey).toBe('2:253');
    expect(byPlace.hizb?.verse.page).toBe(42);
    expect(byPlace.rub?.verse.verseKey).toBe('2:75');
    expect(byPlace.rub?.verse.page).toBe(11);
    expect(heading).toMatchObject({ kind: 'heading', place: 'ayah', n: 5, count: 109, variant: 'ayahNumber' });
    expect(verseKeysOf(rest).slice(0, 2)).toEqual(['1:5', '2:5']);
    expect(rest.every(isVerse)).toBe(true);
  });

  it('٥ with the juz filter: only the juz place', () => {
    const page = searchQuran(executor, '٥', { filter: 'juz' });
    expect(page.results).toHaveLength(1);
    const [only] = page.results;
    expect(only?.kind === 'places' && only.places.map((place) => [place.place, place.n])).toEqual([['juz', 5]]);
  });

  it('٥ with the ayah filter: the heading and the ayahs, no places', () => {
    const page = searchQuran(executor, '٥', { filter: 'ayah' });
    expect(page.results[0]).toMatchObject({ kind: 'heading', place: 'ayah', count: 109 });
    expect(page.results.some((result) => result.kind === 'places')).toBe(false);
    expect(page.results.slice(1).every(isVerse)).toBe(true);
  });

  it('200 under All: only the rub place (there are 240 rubs, no juz, hizb or surah 200), plus ayahs', () => {
    const page = searchQuran(executor, '200');
    const places = page.results.find((result) => result.kind === 'places');
    expect(places?.kind === 'places' && places.places.map((place) => place.place)).toEqual(['rub']);
    expect(page.results.filter(isVerse).length).toBeGreaterThan(0);
  });

  it('a place query overrides the filter: «جزء ٥» with the rub filter is the juz place', () => {
    const page = searchQuran(executor, 'جزء ٥', { filter: 'rub' });
    expect(page.results).toHaveLength(1);
    const [only] = page.results;
    expect(only?.kind === 'places' && only.places.map((place) => place.place)).toEqual(['juz']);
  });

  it.each(['جزء ٣١', 'juz 31', '999', 'حزب ٦١'])('%s names nothing in the Quran: no results', (query) => {
    expect(searchQuran(executor, query).results).toEqual([]);
  });

  it('الربع ٢٤٠ is the last rub, the place exists (the rub range is 1 to 240)', () => {
    const page = searchQuran(executor, 'الربع ٢٤٠');
    expect(page.results).toHaveLength(1);
    const [only] = page.results;
    expect(only?.kind === 'places' && only.places.map((place) => [place.place, place.n])).toEqual([['rub', 240]]);
  });
});

describe('searchQuran grouped text', () => {
  it('groups الرحمن by juz: ascending, each heading before its verses, counts add up to the matches', () => {
    const page = searchQuran(executor, 'الرحمن', { filter: 'juz', limit: 10000 });
    const headings = page.results.filter(isHeading);
    const verses = page.results.filter(isVerse);
    const all = searchQuran(executor, 'الرحمن', { limit: 10000 }).results.filter(isVerse);

    expect(headings.length).toBeGreaterThan(1);
    expect(headings.map((heading) => heading.n)).toEqual([...headings.map((heading) => heading.n)].sort((a, b) => a - b));
    expect(headings.reduce((sum, heading) => sum + heading.count, 0)).toBe(verses.length);
    expect(verses.length).toBe(all.length);

    let current: number | undefined;
    for (const result of page.results) {
      if (result.kind === 'heading') {
        expect(result).toMatchObject({ place: 'juz', variant: 'group' });
        current = result.n;
      } else if (result.kind === 'verse') {
        expect(result.verse.juz).toBe(current);
      } else {
        throw new Error(`unexpected ${result.kind} in a grouped text search`);
      }
    }
    for (const heading of headings) {
      expect(verses.filter((verse) => verse.verse.juz === heading.n)).toHaveLength(heading.count);
    }
  });

  it.each([
    ['surah', (verse: { chapterId: number }) => verse.chapterId],
    ['hizb', (verse: { hizb: number }) => verse.hizb],
    ['rub', (verse: { rubElHizb: number }) => verse.rubElHizb],
    ['ayah', (verse: { verseNumber: number }) => verse.verseNumber],
  ] as const)('groups by %s with a heading per group', (filter, column) => {
    const page = searchQuran(executor, 'الرحمن', { filter, limit: 10000 });
    const headings = page.results.filter(isHeading);
    const verses = page.results.filter(isVerse);

    expect(headings.length).toBeGreaterThan(0);
    expect(headings.every((heading) => heading.place === filter && heading.variant === 'group')).toBe(true);
    expect(headings.reduce((sum, heading) => sum + heading.count, 0)).toBe(verses.length);
    let current: number | undefined;
    for (const result of page.results) {
      if (result.kind === 'heading') {
        current = result.n;
      } else if (result.kind === 'verse') {
        expect(column(result.verse)).toBe(current);
      }
    }
  });

  it('sets the chapter on surah headings and keeps surah name rows out of a juz group', () => {
    const surahPage = searchQuran(executor, 'الرحمن', { filter: 'surah', limit: 10000 });
    for (const heading of surahPage.results.filter(isHeading)) {
      expect(heading.chapter?.id).toBe(heading.n);
    }

    const juzPage = searchQuran(executor, 'الرحمن', { filter: 'juz', limit: 10000 });
    expect(juzPage.results.some((result) => result.kind === 'surah')).toBe(false);
    const allPage = searchQuran(executor, 'الرحمن', { limit: 10000 });
    expect(allPage.results.some((result) => result.kind === 'surah' && result.chapter.id === 55)).toBe(true);
  });

  it('keeps headings unique on a page with a small limit', () => {
    const page = searchQuran(executor, 'الرحمن', { filter: 'juz', limit: 3 });
    const keys = page.results.filter(isHeading).map((heading) => heading.n);
    expect(new Set(keys).size).toBe(keys.length);
    expect(page.hasMore).toBe(true);
  });

  it('puts the surah name matches first when grouping by surah', () => {
    const page = searchQuran(executor, 'البقرة', { filter: 'surah' });
    expect(page.results[0]).toMatchObject({ kind: 'surah', chapter: { id: 2 } });
  });

  it('keeps the All text result: surah name rows first, then ranked verses, no headings', () => {
    const page = searchQuran(executor, 'الحمد لله');
    expect(page.results.some((result) => result.kind === 'heading' || result.kind === 'places')).toBe(false);
    expect(page.results.find(isVerse)).toMatchObject({ verse: { verseKey: '1:2' } });
  });
});
