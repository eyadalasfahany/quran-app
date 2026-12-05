// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
// Not a personal write: nothing here goes to user.db or the outbox (ADR 0106). The question text stays in memory only.
import { useCallback, useEffect, useRef, useState } from 'react';

import { fetchRun, startQuestion, type FiqhRun, type StartResult } from '../api/fiqh-api';

export const POLL_INTERVAL_MS = 2000;
/** The run is given up after five minutes, as the spike's own timeout would have been (ADR 0106). */
export const GIVE_UP_MS = 5 * 60 * 1000;
export const QUESTION_MIN = 3;
export const QUESTION_MAX = 500;

export type FiqhPhase = 'idle' | 'asking' | 'polling' | 'done' | 'error';

export type FiqhErrorKind = Exclude<StartResult['kind'], 'started'> | 'timeout';

export type FiqhState = {
  phase: FiqhPhase;
  /** The question that was sent. It stays on screen with an error, so the user can try again. */
  question: string;
  /** The last run the service reported: its progress while polling, its answer when done. */
  run: FiqhRun | null;
  error: FiqhErrorKind | null;
};

const IDLE: FiqhState = { phase: 'idle', question: '', run: null, error: null };

/**
 * The preview's state machine: idle → asking → polling → done | error. The text the user types is kept on every
 * failure. A new question, or a retry, starts again; an older run is ignored once a newer one has started.
 */
export function useFiqhQuestion() {
  const [text, setText] = useState('');
  const [state, setState] = useState<FiqhState>(IDLE);
  // Each ask gets a token. A result that arrives with an old token is dropped (new question, reset, unmount).
  const tokenRef = useRef(0);

  useEffect(() => {
    const ref = tokenRef;
    return () => {
      ref.current += 1;
    };
  }, []);

  const trimmed = text.trim();
  const canAsk = trimmed.length >= QUESTION_MIN && trimmed.length <= QUESTION_MAX;

  const finish = useCallback((token: number, error: FiqhErrorKind) => {
    if (token === tokenRef.current) {
      setState((previous) => ({ ...previous, error, phase: 'error' }));
    }
  }, []);

  const poll = useCallback(
    async (id: string, token: number, startedAt: number) => {
      for (;;) {
        await delay(POLL_INTERVAL_MS);
        if (token !== tokenRef.current) {
          return;
        }
        if (Date.now() - startedAt >= GIVE_UP_MS) {
          finish(token, 'timeout');
          return;
        }
        const result = await fetchRun(id);
        if (token !== tokenRef.current) {
          return;
        }
        if (result.kind !== 'run') {
          finish(token, result.kind === 'lost' ? 'failed' : result.kind);
          return;
        }
        const { run } = result;
        if (run.status === 'done') {
          if (run.answer === null) {
            finish(token, 'failed');
            return;
          }
          setState((previous) => ({ ...previous, phase: 'done', run }));
          return;
        }
        if (run.status === 'failed') {
          finish(token, run.error_code === 'timeout' ? 'timeout' : 'failed');
          return;
        }
        setState((previous) => ({ ...previous, phase: 'polling', run }));
      }
    },
    [finish],
  );

  const ask = useCallback(async () => {
    const question = text.trim();
    if (question.length < QUESTION_MIN || question.length > QUESTION_MAX) {
      return;
    }
    const token = tokenRef.current + 1;
    tokenRef.current = token;
    setState({ phase: 'asking', question, run: null, error: null });

    const started = await startQuestion(question);
    if (token !== tokenRef.current) {
      return;
    }
    if (started.kind !== 'started') {
      finish(token, started.kind);
      return;
    }
    setState({ phase: 'polling', question, run: null, error: null });
    await poll(started.id, token, Date.now());
  }, [finish, poll, text]);

  const reset = useCallback(() => {
    tokenRef.current += 1;
    setText('');
    setState(IDLE);
  }, []);

  return {
    text,
    setText,
    canAsk,
    state,
    /** True while the request is in flight or the run is being polled: the field and the ask button are locked. */
    busy: state.phase === 'asking' || state.phase === 'polling',
    ask,
    reset,
  };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
