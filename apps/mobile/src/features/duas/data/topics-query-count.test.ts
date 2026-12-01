import type { DatabaseSync } from 'node:sqlite';

import type { SqlExecutor, SqlValue } from '@/core/db/sql-executor';

import { openAzkarContentDb } from '../../../../jest/azkar-test-db';
import {
  seedDuasPackFixture,
  seedDuasV2Fixture,
  seedGroupQuranSpanFixture,
  seedQuranVerseFixtures,
} from '../../../../jest/duas-pack-fixtures';
import { listDuaTopicItems, listDuaTopics } from './topics';

const DUAS_RESOURCE_ID = 50;
const TOPIC = 'prayer';

/** The fixed reference formatter: never reads the database. */
const fakeReference = (ref: { surah: number; verseFrom: number; verseTo: number }) =>
  `FIXTURE ref ${ref.surah}:${ref.verseFrom}-${ref.verseTo}`;

/** Wraps an executor and counts every read (`get` and `all`). Writes are delegated and not counted. */
function countingExecutor(base: SqlExecutor): { executor: SqlExecutor; reads: () => number } {
  let reads = 0;
  const executor: SqlExecutor = {
    exec: (sql) => base.exec(sql),
    run: (sql, params) => base.run(sql, params),
    get: <T>(sql: string, params?: readonly SqlValue[]) => {
      reads += 1;
      return base.get<T>(sql, params);
    },
    all: <T>(sql: string, params?: readonly SqlValue[]) => {
      reads += 1;
      return base.all<T>(sql, params);
    },
    transaction: (fn) => base.transaction(fn),
  };
  return { executor, reads: () => reads };
}

/**
 * A topic with `count` sourced duas, `count` Quran spans held by groups, and one Quranic dua, all linked to TOPIC. Every
 * text is a placeholder. Built on the duas fixtures, so the verses come from them.
 */
function seedTopicWithLinks(executor: SqlExecutor, count: number): void {
  seedDuasPackFixture(executor);
  seedDuasV2Fixture(executor);
  seedGroupQuranSpanFixture(executor);
  seedQuranVerseFixtures(executor);

  let linkId = 1;
  const addLink = (kind: string, key: string) => {
    executor.run(
      'INSERT INTO dua_topic_links (resource_id, id, topic_id, target_kind, target_key, position) VALUES (?, ?, ?, ?, ?, ?)',
      [DUAS_RESOURCE_ID, linkId, TOPIC, kind, key, linkId],
    );
    linkId += 1;
  };

  addLink('quran', 'quran:1:1');
  for (let index = 1; index <= count; index += 1) {
    const itemId = 1000 + index;
    const key = `dua:fixture-${index}`;
    executor.run(`INSERT INTO dua_items (resource_id, id, dua_key, kind, group_id, position) VALUES (?, ?, ?, 'sourced', 21, ?)`, [
      DUAS_RESOURCE_ID,
      itemId,
      key,
      itemId,
    ]);
    executor.run(
      `INSERT INTO dua_sourced_texts (resource_id, item_id, origin, text_ar, text_search) VALUES (?, ?, 'masnun', ?, 'fixture')`,
      [DUAS_RESOURCE_ID, itemId, `FIXTURE text ${index}`],
    );
    executor.run(
      `INSERT INTO dua_sourced_segments (resource_id, item_id, position, kind, text_ar, quran_surah, quran_verse_from, quran_verse_to, word_from, word_to)
       VALUES (?, ?, 1, 'text', ?, NULL, NULL, NULL, NULL, NULL), (?, ?, 2, 'quran', NULL, 1, 1, 1, NULL, NULL)`,
      [DUAS_RESOURCE_ID, itemId, ` FIXTURE block ${index} `, DUAS_RESOURCE_ID, itemId],
    );
    addLink('dua', key);

    const spanId = 2000 + index;
    const spanKey = `masnun:fixture-span-${index}`;
    executor.run(`INSERT INTO dua_items (resource_id, id, dua_key, kind, group_id, position) VALUES (?, ?, ?, 'quran', 21, ?)`, [
      DUAS_RESOURCE_ID,
      spanId,
      spanKey,
      spanId,
    ]);
    executor.run(`INSERT INTO dua_quran_spans (resource_id, item_id, surah, verse_from, verse_to) VALUES (?, ?, 1, 1, 2)`, [
      DUAS_RESOURCE_ID,
      spanId,
    ]);
    addLink('dua', spanKey);
  }
}

describe('duas topics: SQL read count does not grow with the number of links', () => {
  const openedDatabases: DatabaseSync[] = [];

  afterEach(() => {
    for (const database of openedDatabases.splice(0)) {
      database.close();
    }
  });

  /** Reads by `listDuaTopics` (home) and `listDuaTopicItems` (topic page) for a topic with `count` of each kind of link. */
  function measure(count: number): { home: number; items: number; itemCount: number } {
    const opened = openAzkarContentDb();
    openedDatabases.push(opened.database);
    seedTopicWithLinks(opened.executor, count);

    const home = countingExecutor(opened.executor);
    listDuaTopics(home.executor);

    const topic = countingExecutor(opened.executor);
    const items = listDuaTopicItems(topic.executor, TOPIC, fakeReference);

    return { home: home.reads(), items: topic.reads(), itemCount: items.length };
  }

  it('reads the same number of times for 10 and for 100 links', () => {
    const small = measure(10);
    const large = measure(100);
    expect(large.itemCount).toBeGreaterThan(small.itemCount);
    expect(large.home).toBe(small.home);
    expect(large.items).toBe(small.items);
  });
});
