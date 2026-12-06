import type { DatabaseSync } from 'node:sqlite';

import type { SqlExecutor } from '@/core/db/sql-executor';

import { openAzkarUserDb } from '../../../../jest/azkar-test-db';
import {
  deleteConversation,
  getHistory,
  loadTurns,
  saveTurn,
  type FiqhConversationStore,
  type FiqhTurnInput,
  type FiqhTurnStatus,
} from './fiqhConversationRepository';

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

  it('removes every turn and the conversation row on deleteConversation', async () => {
    await saveTurn(turn(1), store);
    await saveTurn(turn(2, 'failed'), store);

    await deleteConversation(store);

    expect(await loadTurns(store)).toEqual([]);
    expect(database.prepare('SELECT COUNT(*) AS n FROM fiqh_conversation').get()).toEqual({ n: 0 });
    expect(await getHistory(3, store)).toEqual([]);
  });

  it('keeps one row when the same id is saved twice', async () => {
    await saveTurn(turn(1), store);
    await saveTurn({ ...turn(1), reply: 'ج1', status: 'out_of_scope', answerPayload: null, summaryOutcome: null }, store);

    const rows = await loadTurns(store);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: 'turn-1', seq: 0, status: 'out_of_scope', reply: 'ج1' });
    expect(await getHistory(3, store)).toEqual([]);
  });
});
