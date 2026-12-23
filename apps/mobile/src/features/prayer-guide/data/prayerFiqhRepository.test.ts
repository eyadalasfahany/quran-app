import type { DatabaseSync } from 'node:sqlite';

import type { SqlExecutor } from '@/core/db/sql-executor';

import { openAzkarContentDb } from '../../../../jest/azkar-test-db';
import {
  FIXTURE_PRAYER_FIQH_BODY_AR,
  FIXTURE_PRAYER_FIQH_REF_LABEL_AR,
  FIXTURE_PRAYER_FIQH_TOPIC_AR,
} from '../constants';
import { loadPrayerFiqhDevFixtures } from './__fixtures__/prayer-fiqh-fixtures';
import {
  getPrayerFiqhItem,
  getPrayerFiqhTopicWithItems,
  hasPrayerFiqhContent,
  listPrayerFiqhTopics,
} from './prayerFiqhRepository';

describe('prayer fiqh repository', () => {
  let database: DatabaseSync;
  let executor: SqlExecutor;

  beforeEach(() => {
    const opened = openAzkarContentDb();
    database = opened.database;
    executor = opened.executor;
  });

  afterEach(() => {
    database.close();
  });

  it('reports no content until a topic row exists', () => {
    expect(hasPrayerFiqhContent(executor)).toBe(false);
    loadPrayerFiqhDevFixtures(executor);
    expect(hasPrayerFiqhContent(executor)).toBe(true);
  });

  it('lists topics in locale order with placeholder titles', () => {
    loadPrayerFiqhDevFixtures(executor);
    const topics = listPrayerFiqhTopics(executor, 'ar');
    expect(topics).toHaveLength(1);
    expect(topics[0]?.title).toBe(FIXTURE_PRAYER_FIQH_TOPIC_AR);
    expect(topics[0]?.slug).toBe('fixture-topic-1');
  });

  it('loads a topic with nested items and references', () => {
    loadPrayerFiqhDevFixtures(executor);
    const detail = getPrayerFiqhTopicWithItems(executor, 'fixture-topic-1', 'ar');
    expect(detail?.items).toHaveLength(1);
    expect(detail?.items[0]?.body).toBe(FIXTURE_PRAYER_FIQH_BODY_AR);
    expect(detail?.items[0]?.children).toHaveLength(1);
    expect(detail?.items[0]?.references[0]?.label).toBe(FIXTURE_PRAYER_FIQH_REF_LABEL_AR);
  });

  it('loads a single item by slug', () => {
    loadPrayerFiqhDevFixtures(executor);
    const item = getPrayerFiqhItem(executor, 'fixture-item-1', 'en');
    expect(item?.topicSlug).toBe('fixture-topic-1');
    expect(item?.body).toContain('FIXTURE body');
  });
});