import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

import { DISCOVER_IDS } from '@/features/discover/registry';

import { buildCatalog } from '../data/catalog';
import type { BadgeRule } from '../data/catalog-types';
import { METRIC_PREFIXES, METRICS } from '../data/metrics';
import { fixtureContentFacts } from '../data/__fixtures__/rewards-fixtures';

/** The `src` folder, from this file (src/features/rewards/state). */
const SRC = join(__dirname, '..', '..', '..');

/** Files that only read metrics: their names do not count as writers. */
const READERS = [
  'features/rewards/state/',
  'features/rewards/data/catalog.ts',
  'features/rewards/data/catalog-types.ts',
  'features/rewards/data/rules.ts',
  'features/rewards/data/snapshot.ts',
  'features/rewards/data/evaluate.ts',
  'features/rewards/data/metrics.ts',
  'features/rewards/data/badge-text.ts',
  'features/rewards/data/streak.ts',
  'features/rewards/data/pauses.ts',
];

/**
 * Metrics the activity log keeps on purpose that no badge rule reads: a reading streak is computed from `reading_day`
 * (and its make-ups), and `item:` rows only stop an item counting twice in a day (`recordItemOnce`).
 */
const READ_BY_STREAKS_OR_DEDUPE = ['reading_day', 'reading_makeup', 'item:'];

/**
 * Written metrics that no badge rule reads yet. `feature:zakat` and `feature:download` are written on first use, but their
 * Discover-style badges read the personal tables instead (`present` rules: zakat_date, downloads). Remove an entry when a
 * rule reads it.
 */
const WRITTEN_BUT_UNREAD = ['feature:zakat', 'feature:download'];

/**
 * Discover rows that no screen marks: none now. `seerah`, `my-quran` and `app.settings` were unmarked until their routes
 * called `useMarkDiscoveredOnFocus`. A row that no screen marks fails the Discover test: its badge could never be earned.
 */
const UNMARKED_DISCOVER_ROWS: string[] = [];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      return sourceFiles(path);
    }
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

/** The app's routes (`apps/mobile/app`) also mark Discover rows. */
const APP = join(SRC, '..', 'app');

const files = [...sourceFiles(SRC), ...sourceFiles(APP)].map((path) => ({
  path,
  rel: relative(SRC, path),
  text: readFileSync(path, 'utf8'),
}));

type Names = { exact: Set<string>; prefixes: Set<string>; literal: Set<string> };

const PREFIX_VALUES = Object.values(METRIC_PREFIXES);

/** What the recording side writes: exact names, prefixes (any id), and literal `prefix + id` names. */
function writers(): Names {
  const names: Names = { exact: new Set(), prefixes: new Set(), literal: new Set() };
  for (const file of files) {
    if (READERS.some((reader) => file.rel === reader || file.rel.startsWith(reader)) || file.rel.includes('__fixtures__')) {
      continue;
    }
    for (const [, key] of file.text.matchAll(/METRICS\.(\w+)/g)) {
      const value = (METRICS as Record<string, string>)[key ?? ''];
      if (value !== undefined) {
        names.exact.add(value);
      }
    }
    for (const [, key, id] of file.text.matchAll(/METRIC_PREFIXES\.(\w+),\s*'([^']+)'/g)) {
      const value = (METRIC_PREFIXES as Record<string, string>)[key ?? ''];
      if (value !== undefined) {
        names.literal.add(`${value}${id ?? ''}`);
      }
    }
    for (const [, key] of file.text.matchAll(/METRIC_PREFIXES\.(\w+)/g)) {
      const value = (METRIC_PREFIXES as Record<string, string>)[key ?? ''];
      if (value !== undefined) {
        names.prefixes.add(value);
      }
    }
  }
  return names;
}

/** The metric names the badge rules read. A name with a prefix and an id is read as that prefix. */
function readers(): Names {
  const names: Names = { exact: new Set(), prefixes: new Set(), literal: new Set() };
  const metricNames = new Set<string>(Object.values(METRICS));
  const add = (name: string) => {
    if (metricNames.has(name)) {
      names.exact.add(name);
      return;
    }
    const prefix = PREFIX_VALUES.find((candidate) => name.startsWith(candidate));
    if (prefix === undefined) {
      names.exact.add(name);
    } else {
      names.prefixes.add(prefix);
    }
  };
  for (const def of buildCatalog(fixtureContentFacts())) {
    const rule: BadgeRule = def.rule;
    switch (rule.kind) {
      case 'sum':
      case 'best-day':
      case 'day-count':
        add(rule.metric);
        break;
      case 'sum-of':
        rule.metrics.forEach(add);
        break;
      case 'distinct':
      case 'sum-best-prefix':
        names.prefixes.add(rule.prefix);
        break;
      case 'feature':
        names.literal.add(`${METRIC_PREFIXES.feature}${rule.id}`);
        break;
      default:
        // Rules that read a table or a flag (present, discover, flag, streak, hijri, pages, khatma) have their own tests.
        break;
    }
  }
  return names;
}

describe('recording and badge rules agree', () => {
  const written = writers();
  const read = readers();

  it('the recording side writes metrics, and the badge rules read them', () => {
    expect(written.exact.size + written.prefixes.size + written.literal.size).toBeGreaterThan(10);
    expect(read.exact.size + read.prefixes.size + read.literal.size).toBeGreaterThan(10);
  });

  it('every catalog rule reads a metric that something writes', () => {
    const unwritten = [
      ...[...read.exact].filter((name) => !written.exact.has(name)),
      ...[...read.prefixes].filter((prefix) => !written.prefixes.has(prefix)).map((prefix) => `${prefix}*`),
      ...[...read.literal].filter(
        (name) => !written.literal.has(name) && !written.exact.has(name) && !writtenByPrefix(name),
      ),
    ];
    expect(unwritten).toEqual([]);
  });

  it('every metric the recording side writes is read by a badge rule, or is listed with its reason', () => {
    const unread = [
      ...[...written.exact].filter((name) => !read.exact.has(name) && !READ_BY_STREAKS_OR_DEDUPE.includes(name)),
      ...[...written.prefixes]
        .filter((prefix) => prefix !== METRIC_PREFIXES.feature && !read.prefixes.has(prefix) && !READ_BY_STREAKS_OR_DEDUPE.includes(prefix))
        .map((prefix) => `${prefix}*`),
      ...[...written.literal].filter(
        (name) => !read.literal.has(name) && !read.exact.has(name) && !readByPrefix(name) && !WRITTEN_BUT_UNREAD.includes(name),
      ),
    ];
    expect(unread).toEqual([]);
  });

  /** A literal name is read through its prefix when a prefix-level rule reads that prefix (`azkar_session:morning`). */
  function readByPrefix(name: string): boolean {
    const prefix = PREFIX_VALUES.find((candidate) => name.startsWith(candidate));
    return prefix !== undefined && prefix !== METRIC_PREFIXES.feature && read.prefixes.has(prefix);
  }

  /** A literal name is written through its prefix when a prefix-level writer exists (not for `feature`, whose ids are literal). */
  function writtenByPrefix(name: string): boolean {
    const prefix = PREFIX_VALUES.find((candidate) => name.startsWith(candidate));
    return prefix !== undefined && prefix !== METRIC_PREFIXES.feature && written.prefixes.has(prefix);
  }
});

describe('Discover rows can be earned', () => {
  it('every Discover row is marked by some screen, except the known tour-only rows', () => {
    const marked = new Set<string>();
    for (const file of files) {
      for (const [, id] of file.text.matchAll(/markDiscovered\('([^']+)'\)/g)) {
        marked.add(id ?? '');
      }
      for (const [, id] of file.text.matchAll(/useMarkDiscoveredOnFocus\('([^']+)'\)/g)) {
        marked.add(id ?? '');
      }
    }
    // The reader's modes mark the three reader rows through `discoverIdForMode`.
    if (files.some((file) => file.text.includes('discoverIdForMode('))) {
      ['reader.mushaf', 'reader.reading', 'reader.focus'].forEach((id) => marked.add(id));
    }
    const unmarked = DISCOVER_IDS.filter((id) => !marked.has(id)).sort();
    expect(unmarked).toEqual([...UNMARKED_DISCOVER_ROWS].sort());
  });
});
