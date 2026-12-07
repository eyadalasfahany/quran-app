import type { DatabaseSync } from 'node:sqlite';

import type { SqlExecutor } from '@/core/db/sql-executor';

import { openAzkarContentDb } from '../../../../jest/azkar-test-db';
import { loadPrayerFiqhDevFixtures } from './__fixtures__/prayer-fiqh-fixtures';
import { hasPrayerFiqhContent } from './prayerFiqhAvailability';

describe('prayer fiqh availability', () => {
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

  it('is false before fixtures load', () => {
    expect(hasPrayerFiqhContent(executor)).toBe(false);
  });

  it('is true after a topic row is inserted', () => {
    loadPrayerFiqhDevFixtures(executor);
    expect(hasPrayerFiqhContent(executor)).toBe(true);
  });
});