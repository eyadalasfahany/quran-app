// Production fiqh question management (ADR 0107, frames in screens/frames/fiqh).
// Saving finished turns to user.db is done by useFiqhChat (ADR 0109), not here.
// Two-part answer (docs/plans/fiqh-two-part-answer.md §3): a `partial` run carries the checked quotes while the summary
// is still written. The phase `answering` shows those quotes; polling goes on until `done`. Once quotes are on screen,
// no later failure becomes an error: the phase ends as `done` with `summaryOutcome` `unknown` and the quotes stay.
import { useCallback, useEffect, useRef, useState } from 'react';

import {
  fetchRun,
  startQuestion,
  type FiqhAnswer,
  type FiqhAnswerMode,
  type FiqhRun,
  type FiqhSourceSelection,
  type StartResult,
} from '../api/fiqh-api';

export type { FiqhRun };

export const POLL_INTERVAL_MS = 2000;
/** The run is given up after five minutes, as the spike's own timeout would have been (ADR 0106). */
export const GIVE_UP_MS = 5 * 60 * 1000;
export const QUESTION_MIN = 3;
export const QUESTION_MAX = 500;

export type FiqhPhase = 'idle' | 'asking' | 'polling' | 'answering' | 'done' | 'error';

export type FiqhErrorKind = Exclude<StartResult['kind'], 'started'> | 'timeout';

/**
 * What became of the summary. `pending` while `answering`; on `done`, `shown`, `dropped` or `none`; `unknown` when the
 * run ended (offline, lost, failed, or the five-minute give-up) after the quotes were already on screen.
 */
export type FiqhSummaryOutcome = 'pending' | 'shown' | 'dropped' | 'none' | 'unknown';

export type FiqhState = {
  phase: FiqhPhase;
  /** The question that was sent. It stays on screen with an error, so the user can try again. */
  question: string;
  /** The last run the service reported: its progress while polling, its answer once partial or done. */
  run: FiqhRun | null;
  error: FiqhErrorKind | null;
  summaryOutcome: FiqhSummaryOutcome | null;
  /** The service's run id and when it was sent, once started: a reload resumes polling it (ADR 0109). */
  runId?: string | null;
  startedAt?: number | null;
  /** The ask searched every source (the «ابحث في كل المذاهب» button). A retry of this ask resends it. */
  allSections?: boolean;
  /** The answer mode and source selection the ask was sent with (ADR 0114). A retry resends them. */
  mode?: FiqhAnswerMode;
  sources?: FiqhSourceSelection | null;
};

/** The options of one ask (ADR 0114): every source, the answer mode, and the sources to search. */
export type FiqhAskOptions = {
  allSections?: boolean;
  mode?: FiqhAnswerMode;
  sources?: FiqhSourceSelection | null;
};

const IDLE: FiqhState = { phase: 'idle', question: '', run: null, error: null, summaryOutcome: null };

/** The outcome of a finished run, from its answer (the summary is shown, dropped, or was never made). */
function outcomeOf(answer: FiqhAnswer): FiqhSummaryOutcome {
  if (answer.summary !== null) {
    return 'shown';
  }
  return answer.summary_dropped ? 'dropped' : 'none';
}

/**
 * The preview's state machine: idle → asking → polling → answering → done | error. `answering` holds the checked quotes
 * of a partial run while the summary is written. The text the user types is kept on every failure. A new question, or a
 * retry, starts again; an older run is ignored once a newer one has started.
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

  /** The run could not be read to the end after its quotes were on screen: keep the quotes, no error screen. */
  const endUnknown = useCallback((token: number) => {
    if (token === tokenRef.current) {
      setState((previous) => ({ ...previous, error: null, phase: 'done', summaryOutcome: 'unknown' }));
    }
  }, []);

  const poll = useCallback(
    async (id: string, token: number, startedAt: number) => {
      // Set once a partial run with an answer is on screen. From then on a stop is `unknown`, never an error.
      let answering = false;
      const stop = (error: FiqhErrorKind) => {
        if (answering) {
          endUnknown(token);
        } else {
          finish(token, error);
        }
      };

      for (;;) {
        await delay(POLL_INTERVAL_MS);
        if (token !== tokenRef.current) {
          return;
        }
        if (Date.now() - startedAt >= GIVE_UP_MS) {
          stop('timeout');
          return;
        }
        const result = await fetchRun(id);
        if (token !== tokenRef.current) {
          return;
        }
        if (result.kind !== 'run') {
          stop(result.kind === 'lost' ? 'failed' : result.kind);
          return;
        }
        const { run } = result;
        if (run.status === 'done') {
          const { answer } = run;
          if (run.out_of_scope) {
            // An out-of-scope run has no answer; its reply is shown as a turn of its own (Step 11).
            setState((previous) => ({ ...previous, phase: 'done', run, summaryOutcome: null }));
            return;
          }
          if (answer === null) {
            stop('failed');
            return;
          }
          const summaryOutcome = outcomeOf(answer);
          setState((previous) => ({ ...previous, phase: 'done', run, summaryOutcome }));
          return;
        }
        if (run.status === 'failed') {
          stop(run.error_code === 'timeout' ? 'timeout' : 'failed');
          return;
        }
        if (run.status === 'partial') {
          if (run.answer === null) {
            stop('failed');
            return;
          }
          answering = true;
          setState((previous) => ({ ...previous, phase: 'answering', run, summaryOutcome: 'pending' }));
          continue;
        }
        if (answering) {
          // The service never goes back from partial; if it did, keep the quotes already on screen.
          continue;
        }
        setState((previous) => ({ ...previous, phase: 'polling', run }));
      }
    },
    [endUnknown, finish],
  );

  const ask = useCallback(
    async (optionalQuestion?: string, history?: { question: string }[], options?: FiqhAskOptions) => {
      const question = optionalQuestion !== undefined ? optionalQuestion.trim() : text.trim();
      if (question.length < QUESTION_MIN || question.length > QUESTION_MAX) {
        return;
      }
      const allSections = options?.allSections === true;
      const mode = options?.mode;
      const sources = options?.sources;
      const token = tokenRef.current + 1;
      tokenRef.current = token;
      setState({ phase: 'asking', question, run: null, error: null, summaryOutcome: null, allSections, mode, sources });

      const started = await startQuestion(question, history, { allSections, mode, sources });
      if (token !== tokenRef.current) {
        return;
      }
      if (started.kind !== 'started') {
        finish(token, started.kind);
        return;
      }
      const startedAt = Date.now();
      setState({ phase: 'polling', question, run: null, error: null, summaryOutcome: null, runId: started.id, startedAt, allSections, mode, sources });
      await poll(started.id, token, startedAt);
    },
    [finish, poll, text]
  );

  /** Picks up a run sent before a reload: polls it again from where the service is (its 5-minute limit still counts). */
  const resume = useCallback(
    async (question: string, runId: string, startedAt: number) => {
      const token = tokenRef.current + 1;
      tokenRef.current = token;
      setState({ phase: 'polling', question, run: null, error: null, summaryOutcome: null, runId, startedAt });
      await poll(runId, token, startedAt);
    },
    [poll]
  );

  const reset = useCallback(() => {
    tokenRef.current += 1;
    setText('');
    setState(IDLE);
  }, []);

  return {
    text,
    setText,
    resume,
    canAsk,
    state,
    /** True while the request is in flight or the run is being polled, also while the quotes wait for the summary. */
    busy: state.phase === 'asking' || state.phase === 'polling' || state.phase === 'answering',
    ask,
    reset,
  };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
