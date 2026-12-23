import type { SqlExecutor } from '@/core/db/sql-executor';
import { openUserDb } from '@/core/db/user/open';

// Reciter favourites live in user.db (ADR 0116 decision 9, ADR 0027). Same shape as the names favourites.
export function isReciterFavourite(reciterId: number, executor?: SqlExecutor): boolean {
  const db = executor ?? openUserDb().executor;
  try {
    return db.get<{ one: number }>('SELECT 1 AS one FROM reciter_favorites WHERE reciter_id = ?', [reciterId]) !== undefined;
  } catch {
    return false;
  }
}

/** Flips the favourite and returns its new state. */
export function toggleReciterFavourite(reciterId: number, executor?: SqlExecutor): boolean {
  const db = executor ?? openUserDb().executor;
  if (isReciterFavourite(reciterId, db)) {
    db.run('DELETE FROM reciter_favorites WHERE reciter_id = ?', [reciterId]);
    return false;
  }
  db.run('INSERT INTO reciter_favorites (reciter_id, created_at) VALUES (?, ?)', [reciterId, Date.now()]);
  return true;
}
