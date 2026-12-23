import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { openAzkarContentDb } from '../../../../jest/azkar-test-db';

// The quiz pack is live before the app update that reads it. An app without the group had already stored the manifest's
// ETag, so the server would answer 304 and the pack would never be downloaded.
it('migration 0027 adds the quiz tables and clears the manifest ETag', () => {
  const { database, executor } = openAzkarContentDb();
  try {
    for (const table of ['quiz_categories', 'quiz_questions', 'quiz_options']) {
      database.exec(`DROP TABLE IF EXISTS ${table}`);
    }
    executor.run("INSERT OR REPLACE INTO meta (key, value) VALUES ('manifest_etag', 'W/\"x\"')");

    const sql = readFileSync(join(process.cwd(), 'src/core/db/content/migrations/0027_quiz.sql'), 'utf8');
    for (const statement of sql.split('--> statement-breakpoint')) {
      database.exec(statement);
    }

    expect(executor.get("SELECT value FROM meta WHERE key = 'manifest_etag'")).toBeUndefined();
    expect(executor.all('SELECT * FROM quiz_questions')).toEqual([]);
  } finally {
    database.close();
  }
});
