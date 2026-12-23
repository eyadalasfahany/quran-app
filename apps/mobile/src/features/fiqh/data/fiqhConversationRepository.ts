import { randomUUID } from 'expo-crypto';

import type { SqlExecutor } from '@/core/db/sql-executor';
import { openUserDb } from '@/core/db/user/open';
import type { fiqhTurnStatuses } from '@/core/db/user/schema';

import type { FiqhAnswerMode, FiqhSourceSelection } from '../api/fiqh-api';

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

/** The answer mode and source selection saved on the conversation (ADR 0114). `sources` null means every source. */
export type FiqhConversationSettings = { mode: FiqhAnswerMode; sources: FiqhSourceSelection | null };

/** A conversation with no row yet (the first chat, before any choice or turn) reads as detailed, every source. */
export const DEFAULT_CONVERSATION_SETTINGS: FiqhConversationSettings = { mode: 'detailed', sources: null };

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

/** The one active conversation row's id, creating it (detailed, every source) when there is none. */
function ensureConversationRow(db: SqlExecutor, timestamp: number, uuid: () => string): string {
  const existing = db.get<{ id: string }>('SELECT id FROM fiqh_conversation LIMIT 1');
  if (existing !== undefined) {
    return existing.id;
  }
  const id = uuid();
  db.run(
    'INSERT INTO fiqh_conversation (id, created_at, updated_at, mode, sources) VALUES (?, ?, ?, ?, NULL)',
    [id, timestamp, timestamp, DEFAULT_CONVERSATION_SETTINGS.mode],
  );
  return id;
}

/** The active conversation's id, or null when no conversation exists yet. */
export async function getConversationId(store?: FiqhConversationStore): Promise<string | null> {
  const { db } = resolveStore(store);
  return db.get<{ id: string }>('SELECT id FROM fiqh_conversation LIMIT 1')?.id ?? null;
}

/** The active conversation's id, creating the row (detailed, every source) when it does not exist yet. */
export async function ensureConversation(store?: FiqhConversationStore): Promise<string> {
  const { db, now, uuid } = resolveStore(store);
  return db.transaction(() => ensureConversationRow(db, now(), uuid));
}

/** The mode and source selection of a conversation. An unknown id, or a bad saved selection, reads as the defaults. */
export async function loadConversationSettings(
  conversationId: string,
  store?: FiqhConversationStore,
): Promise<FiqhConversationSettings> {
  const { db } = resolveStore(store);
  const row = db.get<{ mode: string; sources: string | null }>(
    'SELECT mode, sources FROM fiqh_conversation WHERE id = ?',
    [conversationId],
  );
  if (row === undefined) {
    return DEFAULT_CONVERSATION_SETTINGS;
  }
  return {
    mode: row.mode === 'fast' ? 'fast' : 'detailed',
    sources: parseSources(row.sources),
  };
}

/** Saves the mode and source selection on the conversation. Null sources means every source. */
export async function saveConversationSettings(
  conversationId: string,
  settings: FiqhConversationSettings,
  store?: FiqhConversationStore,
): Promise<void> {
  const { db } = resolveStore(store);
  db.run('UPDATE fiqh_conversation SET mode = ?, sources = ? WHERE id = ?', [
    settings.mode,
    settings.sources === null ? null : JSON.stringify(settings.sources),
    conversationId,
  ]);
}

/** A saved selection read back; anything that is not a JSON object reads as null (every source). */
function parseSources(raw: string | null): FiqhSourceSelection | null {
  if (raw === null) {
    return null;
  }
  try {
    const value: unknown = JSON.parse(raw);
    return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as FiqhSourceSelection) : null;
  } catch {
    return null;
  }
}

/** Saves one turn (a re-save with the same id updates it in place) and creates the single conversation row on first use. */
export async function saveTurn(turn: FiqhTurnInput, store?: FiqhConversationStore): Promise<void> {
  const { db, now, uuid } = resolveStore(store);
  db.transaction(() => {
    const timestamp = now();
    const conversationId = ensureConversationRow(db, timestamp, uuid);
    db.run('UPDATE fiqh_conversation SET updated_at = ? WHERE id = ?', [timestamp, conversationId]);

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

/**
 * «محادثة جديدة»: removes every turn and the conversation row, then starts a new conversation row. The new one takes the
 * mode of the last conversation (the last mode is the default, ADR 0114) and every source (null).
 */
export async function deleteConversation(store?: FiqhConversationStore): Promise<void> {
  const { db, now, uuid } = resolveStore(store);
  db.transaction(() => {
    const last = db.get<{ mode: string }>('SELECT mode FROM fiqh_conversation LIMIT 1');
    db.run('DELETE FROM fiqh_turns');
    db.run('DELETE FROM fiqh_conversation');
    if (last !== undefined) {
      const timestamp = now();
      db.run(
        'INSERT INTO fiqh_conversation (id, created_at, updated_at, mode, sources) VALUES (?, ?, ?, ?, NULL)',
        [uuid(), timestamp, timestamp, last.mode === 'fast' ? 'fast' : 'detailed'],
      );
    }
  });
}
