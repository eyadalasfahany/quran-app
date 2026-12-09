import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { openAzkarContentDb } from '../../../../jest/azkar-test-db';

/*
| Migration 0023: a device that imported the duas pack with older app code kept an incomplete copy marked as current.
| Version 0 makes the next sync import the same pack in full; every other resource and the dua rows stay as they are.
*/

describe('migration 0023 on a content.db at 0022', () => {
  it('resets only the duas version, keeps its rows and other resources, and clears the manifest ETag', () => {
    const { database, executor } = openAzkarContentDb();
    try {
      const insert = 'INSERT OR REPLACE INTO installed_resources (resource_id, "group", version, sha256, last_checked_at) VALUES (?, ?, ?, ?, 0)';
      executor.run(insert, [31, 'azkar', 7, 'a']);
      executor.run(insert, [40, 'duas', 3, 'd']);
      executor.run(insert, [5, 'tafsirs', 4, 't']);
      executor.run('INSERT INTO dua_items (resource_id, id, dua_key, kind, position) VALUES (40, 1, ?, ?, 1)', ['quran:1:1', 'quran']);
      executor.run("INSERT OR REPLACE INTO meta (key, value) VALUES ('manifest_etag', 'W/\"x\"')");

      const sql = readFileSync(join(process.cwd(), 'src/core/db/content/migrations/0023_reimport_duas.sql'), 'utf8');
      for (const statement of sql.split('--> statement-breakpoint')) {
        if (statement.trim() !== '') {
          database.exec(statement);
        }
      }

      expect(
        executor.all<{ id: number; version: number }>(
          'SELECT resource_id AS id, version FROM installed_resources WHERE resource_id IN (5, 31, 40) ORDER BY resource_id',
        ),
      ).toEqual([
        { id: 5, version: 4 },
        { id: 31, version: 7 },
        { id: 40, version: 0 },
      ]);
      expect(executor.get<{ count: number }>('SELECT COUNT(*) AS count FROM dua_items WHERE resource_id = 40')?.count).toBe(1);
      expect(executor.get("SELECT value FROM meta WHERE key = 'manifest_etag'")).toBeUndefined();
    } finally {
      database.close();
    }
  });
});
