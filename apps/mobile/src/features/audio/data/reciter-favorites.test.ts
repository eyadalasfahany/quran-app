import { join } from 'node:path';

import type { SqlExecutor } from '@/core/db/sql-executor';
import { configureUserDatabase } from '@/core/db/user/pragmas';

import { applyContentMigrations } from '../../../../jest/apply-content-migrations';
import { openNodeSqlite } from '../../../../jest/node-sqlite-executor';
import { isReciterFavourite, toggleReciterFavourite } from './reciter-favorites';

const migrationsDir = join(process.cwd(), 'src/core/db/user/migrations');

function openUser(): SqlExecutor {
  const opened = openNodeSqlite(':memory:');
  configureUserDatabase(opened.executor);
  applyContentMigrations(opened.executor, migrationsDir);
  return opened.executor;
}

describe('reciter favourites', () => {
  it('is false for a reciter that was never favourited', () => {
    expect(isReciterFavourite(30, openUser())).toBe(false);
  });

  it('toggles on, then off, and returns the new state', () => {
    const executor = openUser();

    expect(toggleReciterFavourite(30, executor)).toBe(true);
    expect(isReciterFavourite(30, executor)).toBe(true);

    expect(toggleReciterFavourite(30, executor)).toBe(false);
    expect(isReciterFavourite(30, executor)).toBe(false);
  });

  it('keeps each reciter on its own', () => {
    const executor = openUser();

    toggleReciterFavourite(30, executor);

    expect(isReciterFavourite(31, executor)).toBe(false);
    expect(isReciterFavourite(30, executor)).toBe(true);
  });

  it('returns false for an unknown id without writing', () => {
    expect(isReciterFavourite(999, openUser())).toBe(false);
  });
});
