// Manages a chat conversation: saved turns from user.db plus the live turn from useFiqhQuestion (ADR 0107, ADR 0109).
// A finished turn is saved once; the live turn is shown until the next question moves it into the saved list.
import { randomUUID } from 'expo-crypto';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { FiqhAnswerMode, FiqhSourceSelection } from '../api/fiqh-api';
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
  type FiqhConversationSettings,
  type FiqhTurnInput,
  type FiqhTurnRow,
  type FiqhTurnStatus,
} from '../data/fiqhConversationRepository';

import { QUESTION_MAX, QUESTION_MIN, useFiqhQuestion } from './useFiqhQuestion';
import type { FiqhAskOptions, FiqhErrorKind, FiqhPhase, FiqhRun, FiqhSummaryOutcome } from './useFiqhQuestion';

/** A chat stops taking questions after this many turns (developer, 6 Dec 2026). Failed turns count too. */
export const FIQH_CHAT_MAX_TURNS = 20;
/** How many earlier questions the next question is sent with (the condenser's window, ADR 0109). */
const HISTORY_TURNS = 3;

/** A turn: sent question and its run result, with stable local id and phase. */
export type FiqhTurn = {
  id: string; // stable local id, not server run id
  question: string;
  phase: FiqhPhase; // 'asking'|'polling'|'answering'|'done'|'error'
  run: FiqhRun | null;
  error: FiqhErrorKind | null;
  summaryOutcome: FiqhSummaryOutcome | null;
};

/** A saved row back to a turn. A done or out-of-scope row keeps its whole run; the others are errors. */
function toTurn(row: FiqhTurnRow): FiqhTurn {
  const done = row.status === 'done' || row.status === 'out_of_scope';
  return {
    id: row.id,
    question: row.question,
    phase: done ? 'done' : 'error',
    run: done && row.answerPayload !== null ? (JSON.parse(row.answerPayload) as FiqhRun) : null,
    error: done ? null : ((row.errorKind as FiqhErrorKind | null) ?? 'failed'),
    summaryOutcome: row.summaryOutcome,
  };
}

/** The run of a pending row ({run_id, started_at}), or null when the row does not hold one. */
function pendingRun(row: FiqhTurnRow): { run_id: string; started_at: number } | null {
  try {
    const value = JSON.parse(row.answerPayload ?? 'null') as { run_id?: unknown; started_at?: unknown } | null;
    return typeof value?.run_id === 'string' && typeof value.started_at === 'number'
      ? { run_id: value.run_id, started_at: value.started_at }
      : null;
  } catch {
    return null;
  }
}

/** A finished live turn to a row. Device and spend limits are saved as 'limit', other failures as 'failed'. */
function toRow(turn: FiqhTurn): FiqhTurnInput {
  const outOfScope = turn.run?.out_of_scope ?? null;
  const status: FiqhTurnStatus =
    turn.phase === 'done'
      ? outOfScope
        ? 'out_of_scope'
        : 'done'
      : turn.error === 'deviceLimit' || turn.error === 'spendCap'
        ? 'limit'
        : 'failed';
  const outcome = turn.summaryOutcome;
  return {
    id: turn.id,
    question: turn.question,
    answerPayload: turn.run ? JSON.stringify(turn.run) : null,
    reply: outOfScope?.reply ?? null,
    errorKind: turn.phase === 'error' ? turn.error : null,
    status,
    summaryOutcome: outcome === null || outcome === 'pending' ? null : outcome,
    createdAt: Date.now(),
  };
}

export function useFiqhChat() {
  const [turns, setTurns] = useState<FiqhTurn[]>([]);
  const fiqh = useFiqhQuestion();
  const [liveId, setLiveId] = useState(() => randomUUID());
  // Each (turn id, saved status) is written once. A retry of a failed turn saves again under its own id, as done.
  const savedRef = useRef(new Set<string>());
  // The conversation's answer mode and sources (ADR 0114): read from user.db, saved there before the state changes.
  const [settings, setSettings] = useState<FiqhConversationSettings>(DEFAULT_CONVERSATION_SETTINGS);

  const { state } = fiqh;

  const { resume } = fiqh;

  // The saved mode and sources of the active conversation; a new chat has none, so it keeps the defaults.
  useEffect(() => {
    let active = true;
    void getConversationId().then(async (id) => {
      if (id === null) {
        return;
      }
      const saved = await loadConversationSettings(id);
      if (active) {
        setSettings(saved);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Saved turns from user.db. Turns finished this session stay after them, never twice.
  useEffect(() => {
    let active = true;
    void loadTurns().then((rows) => {
      if (!active) {
        return;
      }
      // The last question may still be running (the app was reloaded or closed): pick its run up again.
      const last = rows[rows.length - 1];
      const pending = last?.status === 'pending' ? pendingRun(last) : null;
      if (last && pending) {
        rows = rows.slice(0, -1);
        setLiveId(last.id);
        void resume(last.question, pending.run_id, pending.started_at);
      }
      const saved = rows.map(toTurn);
      setTurns((prev) => {
        const ids = new Set(saved.map((turn) => turn.id));
        return [...saved, ...prev.filter((turn) => !ids.has(turn.id))];
      });
    });
    return () => {
      active = false;
    };
  }, [resume]); // resume is stable (useCallback over stable callbacks), so this runs once, on mount

  // Live turn exists whenever phase !== 'idle', using state.question (run may be null)
  const liveTurn = useMemo(
    (): FiqhTurn | null =>
      state.phase !== 'idle'
        ? {
            id: liveId,
            question: state.question,
            phase: state.phase,
            run: state.run,
            error: state.error,
            summaryOutcome: state.summaryOutcome,
          }
        : null,
    [liveId, state.phase, state.question, state.run, state.error, state.summaryOutcome]
  );

  // A sent question is saved as pending with its run id, so a reload can resume it; its final row replaces it (same id)
  useEffect(() => {
    if (!liveTurn || !state.runId || !state.startedAt || (liveTurn.phase !== 'polling' && liveTurn.phase !== 'answering')) {
      return;
    }
    const key = `${liveTurn.id}:pending`;
    if (savedRef.current.has(key)) {
      return;
    }
    savedRef.current.add(key);
    void saveTurn({
      id: liveTurn.id,
      question: liveTurn.question,
      answerPayload: JSON.stringify({ run_id: state.runId, started_at: state.startedAt }),
      reply: null,
      errorKind: null,
      status: 'pending',
      summaryOutcome: null,
      createdAt: Date.now(),
    });
  }, [liveTurn, state.runId, state.startedAt]);

  // Save a finished turn once per state (the live turn is not in the DB until it finishes). A later re-poll can change the
  // status, the error or the summary of the same turn (ADR 0132), and that is saved under the same id.
  useEffect(() => {
    if (!liveTurn || (liveTurn.phase !== 'done' && liveTurn.phase !== 'error')) {
      return;
    }
    const row = toRow(liveTurn);
    const key = `${liveTurn.id}:${row.status}:${row.errorKind ?? ''}:${row.summaryOutcome ?? ''}`;
    if (savedRef.current.has(key)) {
      return;
    }
    savedRef.current.add(key);
    void saveTurn(row);
  }, [liveTurn]);

  // All turns: saved + live (if any and not already in the saved list)
  const allTurns = useMemo(
    (): FiqhTurn[] => (liveTurn && !turns.some((turn) => turn.id === liveTurn.id) ? [...turns, liveTurn] : turns),
    [turns, liveTurn]
  );

  // Only the live turn can be limited: a saved limit row must not lock the composer after a restart
  const limited = liveTurn?.error === 'deviceLimit' || liveTurn?.error === 'spendCap';
  const chatFull = allTurns.length >= FIQH_CHAT_MAX_TURNS;

  // Send: move live turn into past (if done/error), then ask with the last questions as history
  // One ask path for the composer and for a follow-up offer (ADR 0127): the same history, mode and sources.
  const sendQuestion = useCallback(
    async (question: string, fromComposer: boolean) => {
      if (question.length < QUESTION_MIN || chatFull) {
        return;
      }

      const history = await getHistory(HISTORY_TURNS);
      // A finished live turn moves into the past with the id it already had, so it does not remount
      if (liveTurn && (state.phase === 'done' || state.phase === 'error')) {
        setTurns((prev) => (prev.some((turn) => turn.id === liveTurn.id) ? prev : [...prev, liveTurn]));
      }
      setLiveId(randomUUID());
      if (fromComposer) {
        fiqh.setText(''); // the question moves into its bubble; the field is empty for the next one (frame FiqhProgress)
      }
      await fiqh.ask(question, history.length > 0 ? history : undefined, { mode: settings.mode, sources: settings.sources });
    },
    [chatFull, fiqh, liveTurn, settings, state.phase]
  );

  const send = useCallback(() => sendQuestion(fiqh.text.trim(), true), [fiqh.text, sendQuestion]);

  /** A follow-up offer under an answer: asked as the next question, the composer text is left as it is (ADR 0127). */
  const askFollowUp = useCallback((question: string) => sendQuestion(question.trim(), false), [sendQuestion]);

  /**
   * Asks the question again with these options, as the newest turn: the finished live turn moves into the past, and the
   * composer text is left as it is. The conversation's mode and sources are not changed by it.
   */
  const askAgain = useCallback(
    async (question: string, options: FiqhAskOptions) => {
      const trimmed = question.trim();
      if (trimmed.length < QUESTION_MIN || trimmed.length > QUESTION_MAX || chatFull || fiqh.busy || limited) {
        return;
      }

      const history = await getHistory(HISTORY_TURNS);
      if (liveTurn && (state.phase === 'done' || state.phase === 'error')) {
        setTurns((prev) => (prev.some((turn) => turn.id === liveTurn.id) ? prev : [...prev, liveTurn]));
      }
      setLiveId(randomUUID());
      await fiqh.ask(trimmed, history.length > 0 ? history : undefined, options);
    },
    [chatFull, fiqh, limited, liveTurn, state.phase]
  );

  // Search all sources (the «ابحث في كل المذاهب» button): the question again with every source, for this question only.
  const searchAll = useCallback(
    (question: string) => askAgain(question, { allSections: true, mode: settings.mode }),
    [askAgain, settings.mode]
  );

  // Detailed answer (the «عرض الإجابة المفصّلة» button under a fast answer): the question again in detailed mode, with the
  // conversation's sources. The conversation's mode is unchanged (ADR 0114).
  const showDetailed = useCallback(
    (question: string) => askAgain(question, { mode: 'detailed', sources: settings.sources }),
    [askAgain, settings.sources]
  );

  // Retry: re-send the failed live turn's question with its history (replace live turn, no duplicate). An ask is sent the
  // same way again: every source, the mode and the sources it had.
  const retry = useCallback(async () => {
    if (state.phase === 'error' && state.question.length >= QUESTION_MIN) {
      const history = await getHistory(HISTORY_TURNS);
      await fiqh.ask(state.question, history.length > 0 ? history : undefined, {
        allSections: state.allSections === true,
        mode: state.mode,
        sources: state.sources,
      });
    }
  }, [fiqh, state.allSections, state.mode, state.phase, state.question, state.sources]);

  // New chat: delete the saved conversation, then clear all turns and reset. The new chat keeps the mode and has every source.
  const newChat = useCallback(async () => {
    await deleteConversation();
    setTurns([]);
    setSettings((previous) => ({ mode: previous.mode, sources: null }));
    fiqh.reset();
  }, [fiqh]);

  // The mode of the conversation: saved to user.db first, then the state changes (ADR 0114). Nothing waits on the network.
  const saveSettings = useCallback(async (next: FiqhConversationSettings) => {
    const id = await ensureConversation();
    await saveConversationSettings(id, next);
    setSettings(next);
  }, []);

  const setMode = useCallback(
    (mode: FiqhAnswerMode) => saveSettings({ ...settings, mode }),
    [saveSettings, settings]
  );

  const setSources = useCallback(
    (sources: FiqhSourceSelection | null) => saveSettings({ ...settings, sources }),
    [saveSettings, settings]
  );

  const trimmedText = fiqh.text.trim();
  const canSend =
    trimmedText.length >= QUESTION_MIN &&
    trimmedText.length <= QUESTION_MAX &&
    !limited &&
    !chatFull &&
    !fiqh.busy;

  return {
    turns: allTurns,
    liveTurnId: liveTurn?.id ?? null,
    text: fiqh.text,
    setText: fiqh.setText,
    canSend,
    busy: fiqh.busy,
    limited,
    chatFull,
    mode: settings.mode,
    sources: settings.sources,
    setMode,
    setSources,
    send,
    askFollowUp,
    searchAll,
    showDetailed,
    retry,
    newChat,
  };
}
