import type { DatabaseSync } from 'node:sqlite';

import type { SqlExecutor } from '@/core/db/sql-executor';
import { rankedHitsSql, rankedMatches } from '@/features/search/ftsQuery';

import { openAzkarContentDb } from '../../../../jest/azkar-test-db';

// FIXTURE rows, not hadith text.
describe('whole words first (ADR 0159 §3)', () => {
  let database: DatabaseSync;
  let executor: SqlExecutor;

  beforeEach(() => {
    ({ database, executor } = openAzkarContentDb());
    const rows = ['بعرفات', 'نص تجريبي طويل فيه كلمات كثيرة قبل عرفات وبعدها', 'لا شيء', 'عرفاتية'];
    rows.forEach((text, index) => {
      executor.run('INSERT INTO search_hadith (entry_id, resource_id, text_search) VALUES (?, 1, ?)', [index + 1, text]);
    });
  });

  afterEach(() => database.close());

  it('puts the whole word first, then a longer word, then one behind an attached letter', () => {
    const rows = executor.all<{ id: number; tier: number }>(
      `SELECT id, tier FROM (${rankedHitsSql('search_hadith')}) ORDER BY tier, score`,
      rankedMatches(['عرفات']) ?? [],
    );
    expect(rows.map((row) => [row.id, row.tier])).toEqual([
      [2, 0],
      [4, 1],
      [1, 2],
    ]);
  });
});
