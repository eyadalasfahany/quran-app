import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';

import type { SqlExecutor } from '@/core/db/sql-executor';
import { configureUserDatabase } from '@/core/db/user/pragmas';

import { openAzkarUserDb } from '../../../../jest/azkar-test-db';
import { openNodeSqlite } from '../../../../jest/node-sqlite-executor';
import {
  DEFAULT_CONVERSATION_SETTINGS,
  deleteConversation,
  ensureConversation,
  getConversationId,
  getHistory,
  loadConversationSettings,
  loadTurns,
  saveConversationSettings,
  saveTurn,
  type FiqhConversationStore,
  type FiqhTurnInput,
  type FiqhTurnStatus,
} from './fiqhConversationRepository';

const migrationsDir = join(process.cwd(), 'src/core/db/user/migrations');

// Placeholder text only: these tests check order and status, never religious content.
function turn(n: number, status: FiqhTurnStatus = 'done'): FiqhTurnInput {
  return {
    id: `turn-${n}`,
    question: `س${n}`,
    status,
    answerPayload: status === 'done' ? `{"a":${n}}` : null,
    reply: status === 'out_of_scope' ? `ج${n}` : null,
    errorKind: status === 'failed' || status === 'limit' ? 'upstream' : null,
    summaryOutcome: status === 'done' ? 'shown' : null,
    createdAt: 1_000 + n,
  };
}

describe('fiqhConversationRepository', () => {
  let database: DatabaseSync;
  let executor: SqlExecutor;
  let store: FiqhConversationStore;
  let ids: number;

  beforeEach(() => {
    const opened = openAzkarUserDb();
    database = opened.database;
    executor = opened.executor;
    ids = 0;
    store = { db: executor, now: () => 5_000, uuid: () => `conversation-${(ids += 1)}` };
  });

  afterEach(() => {
    database.close();
  });

  it('returns empty lists on an empty database', async () => {
    expect(await loadTurns(store)).toEqual([]);
    expect(await getHistory(3, store)).toEqual([]);
  });

  it('saves turns and loads them in seq order with the conversation row', async () => {
    await saveTurn(turn(1), store);
    await saveTurn(turn(2, 'out_of_scope'), store);

    const rows = await loadTurns(store);
    expect(rows.map((row) => [row.seq, row.id, row.question, row.status])).toEqual([
      [0, 'turn-1', 'س1', 'done'],
      [1, 'turn-2', 'س2', 'out_of_scope'],
    ]);
    expect(rows[0]).toMatchObject({ conversationId: 'conversation-1', answerPayload: '{"a":1}', summaryOutcome: 'shown' });
    expect(rows[1]).toMatchObject({ reply: 'ج2', answerPayload: null, errorKind: null });
    expect(database.prepare('SELECT id FROM fiqh_conversation').all()).toEqual([{ id: 'conversation-1' }]);
  });

  it('returns the last n done questions oldest first', async () => {
    for (const n of [1, 2, 3]) {
      await saveTurn(turn(n), store);
    }
    expect(await getHistory(3, store)).toEqual([{ question: 'س1' }, { question: 'س2' }, { question: 'س3' }]);
  });

  it('returns only the last 3 of 5 done turns', async () => {
    for (const n of [1, 2, 3, 4, 5]) {
      await saveTurn(turn(n), store);
    }
    expect(await getHistory(3, store)).toEqual([{ question: 'س3' }, { question: 'س4' }, { question: 'س5' }]);
  });

  it('skips out_of_scope, failed and limit turns', async () => {
    await saveTurn(turn(1), store);
    await saveTurn(turn(2, 'out_of_scope'), store);
    await saveTurn(turn(3, 'failed'), store);
    await saveTurn(turn(4, 'limit'), store);
    await saveTurn(turn(5), store);

    expect(await getHistory(3, store)).toEqual([{ question: 'س1' }, { question: 'س5' }]);
    expect(await loadTurns(store)).toHaveLength(5);
  });

  it('removes every turn on deleteConversation and starts a new conversation row', async () => {
    await saveTurn(turn(1), store);
    await saveTurn(turn(2, 'failed'), store);
    const oldId = await getConversationId(store);

    await deleteConversation(store);

    expect(await loadTurns(store)).toEqual([]);
    expect(database.prepare('SELECT id FROM fiqh_conversation').all()).toEqual([{ id: 'conversation-2' }]);
    expect(await getConversationId(store)).not.toBe(oldId);
    expect(await getHistory(3, store)).toEqual([]);
  });

  it('gives a new conversation the mode of the last one and every source', async () => {
    const id = await ensureConversation(store);
    await saveConversationSettings(id, { mode: 'fast', sources: { branches: ['hanafi'] } }, store);
    await saveTurn(turn(1), store);

    await deleteConversation(store);

    const next = await getConversationId(store);
    expect(next).not.toBeNull();
    expect(await loadConversationSettings(next ?? '', store)).toEqual({ mode: 'fast', sources: null });
  });

  it('starts a new conversation as detailed when nothing was saved before', async () => {
    await deleteConversation(store);
    expect(await getConversationId(store)).toBeNull();
  });

  it('keeps one row when the same id is saved twice', async () => {
    await saveTurn(turn(1), store);
    await saveTurn({ ...turn(1), reply: 'ج1', status: 'out_of_scope', answerPayload: null, summaryOutcome: null }, store);

    const rows = await loadTurns(store);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: 'turn-1', seq: 0, status: 'out_of_scope', reply: 'ج1' });
    expect(await getHistory(3, store)).toEqual([]);
  });

  it('returns no conversation id before the first turn or choice', async () => {
    expect(await getConversationId(store)).toBeNull();
  });

  it('creates the conversation once with the detailed default, and returns the same id after', async () => {
    const first = await ensureConversation(store);
    const second = await ensureConversation(store);

    expect(second).toBe(first);
    expect(await loadConversationSettings(first, store)).toEqual(DEFAULT_CONVERSATION_SETTINGS);
    expect(database.prepare('SELECT COUNT(*) AS n FROM fiqh_conversation').get()).toEqual({ n: 1 });
  });

  it('reads the defaults for an unknown conversation', async () => {
    expect(await loadConversationSettings('missing', store)).toEqual({ mode: 'detailed', sources: null });
  });

  it('saves and reads back the mode and a source selection', async () => {
    const id = await ensureConversation(store);
    const sources = { branches: ['hanbali', 'fatwas'] as const, excluded_books: ['كتاب تجريبي ١'], excluded_authors: [] };

    await saveConversationSettings(id, { mode: 'fast', sources: { ...sources, branches: [...sources.branches] } }, store);

    expect(await loadConversationSettings(id, store)).toEqual({
      mode: 'fast',
      sources: { branches: ['hanbali', 'fatwas'], excluded_books: ['كتاب تجريبي ١'], excluded_authors: [] },
    });
  });

  it('saves null sources as every source', async () => {
    const id = await ensureConversation(store);
    await saveConversationSettings(id, { mode: 'detailed', sources: { excluded_books: ['x'] } }, store);
    await saveConversationSettings(id, { mode: 'detailed', sources: null }, store);

    expect(await loadConversationSettings(id, store)).toEqual({ mode: 'detailed', sources: null });
    expect(database.prepare('SELECT sources FROM fiqh_conversation').get()).toEqual({ sources: null });
  });

  it('reads a bad saved selection as every source', async () => {
    const id = await ensureConversation(store);
    database.prepare('UPDATE fiqh_conversation SET sources = ? WHERE id = ?').run('not json', id);
    expect(await loadConversationSettings(id, store)).toEqual({ mode: 'detailed', sources: null });
    database.prepare('UPDATE fiqh_conversation SET sources = ? WHERE id = ?').run('[1,2]', id);
    expect(await loadConversationSettings(id, store)).toEqual({ mode: 'detailed', sources: null });
  });

  it('creates the conversation with the detailed default when the first turn is saved', async () => {
    await saveTurn(turn(1), store);
    const id = await getConversationId(store);
    expect(await loadConversationSettings(id ?? '', store)).toEqual(DEFAULT_CONVERSATION_SETTINGS);
  });

  it('adds mode and sources in migration 0009 and keeps the saved conversation and turns', () => {
    const { database: old, executor } = openNodeSqlite(':memory:');
    try {
      configureUserDatabase(executor);
      const journal = JSON.parse(readFileSync(join(migrationsDir, 'meta/_journal.json'), 'utf8')) as {
        entries: { tag: string }[];
      };
      const before = journal.entries.map((entry) => entry.tag).filter((tag) => tag < '0009');
      for (const tag of before) {
        executor.exec(readFileSync(join(migrationsDir, `${tag}.sql`), 'utf8'));
      }
      executor.run(`INSERT INTO fiqh_conversation (id, created_at, updated_at) VALUES ('old', 1, 2)`);
      executor.run(
        `INSERT INTO fiqh_turns (id, conversation_id, seq, question, answer_payload, reply, error_kind, status, summary_outcome, created_at)
         VALUES ('t1', 'old', 0, 'س1', NULL, NULL, NULL, 'failed', NULL, 3)`,
      );

      executor.exec(readFileSync(join(migrationsDir, '0009_good_landau.sql'), 'utf8'));

      expect(old.prepare('SELECT id, mode, sources FROM fiqh_conversation').all()).toEqual([
        { id: 'old', mode: 'detailed', sources: null },
      ]);
      expect(old.prepare('SELECT id, question FROM fiqh_turns').all()).toEqual([{ id: 't1', question: 'س1' }]);
    } finally {
      old.close();
    }
  });
});
