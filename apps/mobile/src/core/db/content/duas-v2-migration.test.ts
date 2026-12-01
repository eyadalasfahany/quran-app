import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { openAzkarContentDb } from '../../../../jest/azkar-test-db';

/*
| ADR 0105, migration 0021: Duas v2 adds two tables and four nullable columns to a content.db that is at 0020. Nothing is
| backfilled: an existing dua group or Quran span keeps NULL in every new column.
*/

const MIGRATION = '0021_duas_v2.sql';

describe('migration 0021 on a content.db at 0020', () => {
  it('adds the new columns and tables, and leaves an existing group and span as NULL', () => {
    const { database, executor } = openAzkarContentDb();
    try {
      // Rebuild the 0020 shape: no new columns, no new tables, and one group and one span stored before the migration.
      database.exec('DROP TABLE dua_sourced_segments');
      database.exec('DROP TABLE dua_sourced_texts');
      database.exec('DROP TABLE dua_key_aliases');
      database.exec('ALTER TABLE dua_groups DROP COLUMN origin');
      database.exec('ALTER TABLE dua_groups DROP COLUMN parent_id');
      database.exec('ALTER TABLE dua_quran_spans DROP COLUMN word_from');
      database.exec('ALTER TABLE dua_quran_spans DROP COLUMN word_to');
      database.exec("INSERT INTO dua_groups (resource_id, id, source_category_id, title, position) VALUES (1, 1, 301, 'FIXTURE group', 1)");
      database.exec('INSERT INTO dua_quran_spans (resource_id, item_id, surah, verse_from) VALUES (1, 1, 1, 1)');

      const sql = readFileSync(join(process.cwd(), 'src/core/db/content/migrations', MIGRATION), 'utf8');
      for (const statement of sql.split('--> statement-breakpoint')) {
        const trimmed = statement.trim();
        if (trimmed !== '') {
          database.exec(trimmed);
        }
      }

      const groupColumns = executor.all<{ name: string }>('PRAGMA table_info(dua_groups)').map((column) => column.name);
      expect(groupColumns).toEqual(expect.arrayContaining(['origin', 'parent_id']));
      const spanColumns = executor.all<{ name: string }>('PRAGMA table_info(dua_quran_spans)').map((column) => column.name);
      expect(spanColumns).toEqual(expect.arrayContaining(['word_from', 'word_to']));

      expect(executor.get<{ origin: string | null; parentId: number | null }>(
        'SELECT origin, parent_id AS parentId FROM dua_groups WHERE resource_id = 1 AND id = 1',
      )).toEqual({ origin: null, parentId: null });
      expect(executor.get<{ wordFrom: number | null; wordTo: number | null }>(
        'SELECT word_from AS wordFrom, word_to AS wordTo FROM dua_quran_spans WHERE resource_id = 1 AND item_id = 1',
      )).toEqual({ wordFrom: null, wordTo: null });

      for (const table of ['dua_sourced_texts', 'dua_key_aliases', 'dua_sourced_segments']) {
        expect(executor.get<{ count: number }>(`SELECT COUNT(*) AS count FROM ${table}`)?.count).toBe(0);
      }
    } finally {
      database.close();
    }
  });
});
