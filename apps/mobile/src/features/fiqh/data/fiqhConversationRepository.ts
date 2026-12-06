import { randomUUID } from 'expo-crypto';

import type { SqlExecutor } from '@/core/db/sql-executor';
import { openUserDb } from '@/core/db/user/open';
import type { fiqhTurnStatuses } from '@/core/db/user/schema';

export type FiqhTurnStatus = (typeof fiqhTurnStatuses)[number];

export type FiqhTurnRow = {
  id: string;
  conversationId: string;
  seq: number;
  question: string;
  answerPayload: string | null;
  reply: string | null;
  errorKind: string | null;
  status: FiqhTurnStatus;
  summaryOutcome: 'shown' | 'dropped' | 'none' | 'unknown' | null;
  createdAt: number;
};

export type FiqhTurnInput = Omit<FiqhTurnRow, 'conversationId' | 'seq'>;

export type FiqhConversationStore = {
  db: SqlExecutor;
  now?: () => number;
  uuid?: () => string;
};

function resolveStore(store?: FiqhConversationStore): { db: SqlExecutor; now: () => number; uuid: () => string } {
  return {
    db: store?.db ?? openUserDb().executor,
    now: store?.now ?? Date.now,
    uuid: store?.uuid ?? randomUUID,
  };
}

const SELECT_TURN = `
  SELECT
    id,
    conversation_id AS conversationId,
    seq,
    question,
    answer_payload AS answerPayload,
    reply,
    error_kind AS errorKind,
    status,
    summary_outcome AS summaryOutcome,
    created_at AS createdAt
  FROM fiqh_turns
`;

/** Saves one turn (a re-save with the same id updates it in place) and creates the single conversation row on first use. */
export async function saveTurn(turn: FiqhTurnInput, store?: FiqhConversationStore): Promise<void> {
  const { db, now, uuid } = resolveStore(store);
  db.transaction(() => {
    const timestamp = now();
    const existing = db.get<{ id: string }>('SELECT id FROM fiqh_conversation LIMIT 1');
    let conversationId = existing?.id;
    if (conversationId === undefined) {
      conversationId = uuid();
      db.run('INSERT INTO fiqh_conversation (id, created_at, updated_at) VALUES (?, ?, ?)', [
        conversationId,
        timestamp,
        timestamp,
      ]);
    } else {
      db.run('UPDATE fiqh_conversation SET updated_at = ? WHERE id = ?', [timestamp, conversationId]);
    }

    const next = db.get<{ seq: number }>(
      'SELECT COALESCE(MAX(seq), -1) + 1 AS seq FROM fiqh_turns WHERE conversation_id = ?',
      [conversationId],
    );
    db.run(
      `INSERT INTO fiqh_turns (id, conversation_id, seq, question, answer_payload, reply, error_kind, status, summary_outcome, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         question = excluded.question,
         answer_payload = excluded.answer_payload,
         reply = excluded.reply,
         error_kind = excluded.error_kind,
         status = excluded.status,
         summary_outcome = excluded.summary_outcome`,
      [
        turn.id,
        conversationId,
        next?.seq ?? 0,
        turn.question,
        turn.answerPayload,
        turn.reply,
        turn.errorKind,
        turn.status,
        turn.summaryOutcome,
        turn.createdAt,
      ],
    );
  });
}

/** All turns of the conversation, oldest first. */
export async function loadTurns(store?: FiqhConversationStore): Promise<FiqhTurnRow[]> {
  const { db } = resolveStore(store);
  return db.all<FiqhTurnRow>(`${SELECT_TURN} ORDER BY seq ASC`);
}

/** The questions of the last `n` completed turns, oldest first. Only `done` turns are history. */
export async function getHistory(n: number, store?: FiqhConversationStore): Promise<{ question: string }[]> {
  const { db } = resolveStore(store);
  return db.all<{ question: string }>(
    `SELECT question FROM (
       SELECT question, seq FROM fiqh_turns WHERE status = 'done' ORDER BY seq DESC LIMIT ?
     ) ORDER BY seq ASC`,
    [n],
  );
}

/** «محادثة جديدة»: removes every turn and the conversation row together. */
export async function deleteConversation(store?: FiqhConversationStore): Promise<void> {
  const { db } = resolveStore(store);
  db.transaction(() => {
    db.run('DELETE FROM fiqh_turns');
    db.run('DELETE FROM fiqh_conversation');
  });
}
