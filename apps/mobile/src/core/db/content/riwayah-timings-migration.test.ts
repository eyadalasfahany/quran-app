import type { SqlExecutor } from '@/core/db/sql-executor';

import { openAzkarContentDb } from '../../../../jest/azkar-test-db';

// Step 14: migration 0026 adds the riwayah_timings table and recitations.riwayah_key. The test applies every content
// migration (the real SQL, in order) and checks the table and column that 0026 creates.

type SqliteColumn = { name: string; type: string; notnullFlag: number; pk: number };
type PragmaColumn = { name: string; type: string; notnull: number; pk: number };

function columnsOf(executor: SqlExecutor, table: string): SqliteColumn[] {
  return executor.all<PragmaColumn>(`PRAGMA table_info(${table})`).map((row) => ({
    name: row.name,
    notnullFlag: row.notnull,
    pk: row.pk,
    type: row.type.toLowerCase(),
  }));
}

describe('migration 0026: riwayah timings', () => {
  it('creates riwayah_timings with the pack column order and the (audio_file_id, ayah) key', () => {
    const { executor, database } = openAzkarContentDb();
    try {
      expect(columnsOf(executor, 'riwayah_timings')).toEqual([
        { name: 'audio_file_id', notnullFlag: 1, pk: 1, type: 'integer' },
        { name: 'ayah', notnullFlag: 1, pk: 2, type: 'integer' },
        { name: 'start_ms', notnullFlag: 1, pk: 0, type: 'integer' },
        { name: 'end_ms', notnullFlag: 1, pk: 0, type: 'integer' },
        { name: 'segments', notnullFlag: 0, pk: 0, type: 'text' },
      ]);
    } finally {
      database.close();
    }
  });

  it('adds a nullable riwayah_key to recitations', () => {
    const { executor, database } = openAzkarContentDb();
    try {
      const key = columnsOf(executor, 'recitations').find((column) => column.name === 'riwayah_key');
      expect(key).toEqual({ name: 'riwayah_key', notnullFlag: 0, pk: 0, type: 'text' });
    } finally {
      database.close();
    }
  });
});
