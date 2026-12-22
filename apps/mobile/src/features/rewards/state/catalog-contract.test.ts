import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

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
 * (and its make-ups), `item:` rows only stop an item counting twice in a day (`recordItemOnce`), and reading time is
 * shown by «لوحتي» (`my-quran/stats/statistics.ts`), where no badge rewards staying on a page.
 */
const READ_BY_STREAKS_OR_DEDUPE = ['reading_day', 'reading_makeup', 'item:', 'quran_read_seconds'];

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
      default:
        // Rules that read a table or a flag (present, flag, streak, hijri, pages, khatma) have their own tests.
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
        .filter((prefix) => !read.prefixes.has(prefix) && !READ_BY_STREAKS_OR_DEDUPE.includes(prefix))
        .map((prefix) => `${prefix}*`),
      ...[...written.literal].filter((name) => !read.literal.has(name) && !read.exact.has(name) && !readByPrefix(name)),
    ];
    expect(unread).toEqual([]);
  });

  /** A literal name is read through its prefix when a prefix-level rule reads that prefix (`azkar_session:morning`). */
  function readByPrefix(name: string): boolean {
    const prefix = PREFIX_VALUES.find((candidate) => name.startsWith(candidate));
    return prefix !== undefined && read.prefixes.has(prefix);
  }

  /** A literal name is written through its prefix when a prefix-level writer exists. */
  function writtenByPrefix(name: string): boolean {
    const prefix = PREFIX_VALUES.find((candidate) => name.startsWith(candidate));
    return prefix !== undefined && written.prefixes.has(prefix);
  }
});
