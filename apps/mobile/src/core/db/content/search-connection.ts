import { openDatabaseAsync, type SQLiteBindValue, type SQLiteDatabase } from 'expo-sqlite';

import { CONTENT_DATABASE } from './open';

// One read-only connection of its own, opened on first use. Its queries run off the JS thread (ADR 0159 §4), so a slow
// search never holds the screen. It is separate from the sync connection that every other read uses.
let connection: Promise<SQLiteDatabase> | null = null;

function openReadConnection(): Promise<SQLiteDatabase> {
  connection ??= openDatabaseAsync(CONTENT_DATABASE, { useNewConnection: true })
    .then(async (db) => {
      await db.execAsync('PRAGMA query_only = ON');
      return db;
    })
    .catch((error: unknown) => {
      // Forget the failed open, so the next call tries again.
      connection = null;
      throw error;
    });
  return connection;
}

/** Reads rows from `content.db` on the background connection. Rejects when the database cannot be opened. */
export async function readContentAsync<T>(sql: string, params: readonly SQLiteBindValue[] = []): Promise<T[]> {
  const db = await openReadConnection();
  return db.getAllAsync<T>(sql, [...params]);
}
