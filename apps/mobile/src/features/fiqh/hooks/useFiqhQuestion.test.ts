// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { act, renderHook } from '@testing-library/react-native';

import { fetchRun, startQuestion, type FiqhRun, type FiqhSection, type RunResult } from '../api/fiqh-api';

import { GIVE_UP_MS, POLL_INTERVAL_MS, useFiqhQuestion } from './useFiqhQuestion';

jest.mock('../api/fiqh-api', () => ({ fetchRun: jest.fn(), startQuestion: jest.fn() }));

const mockStart = startQuestion as jest.MockedFunction<typeof startQuestion>;
const mockFetch = fetchRun as jest.MockedFunction<typeof fetchRun>;

// Placeholder text only: never a real question or ruling (ADR 0106).
const QUESTION = 'نص تجريبي — ليس سؤالًا';

function run(overrides: Partial<FiqhRun>): FiqhRun {
  return { id: 'run-1', status: 'running', progress: [], answer: null, error_code: null, out_of_scope: null, ...overrides };
}

const ANSWER: NonNullable<FiqhRun['answer']> = {
  question: QUESTION,
  summary: null,
  summary_dropped: false,
  summary_pending: false,
  pending_sections: [],
  focus_pending: false,
  sections: [],
  narrowed_to: null,
  mode: 'detailed',
  filtered: false,
  offers: [],
  elapsed_seconds: 1,
  api_requests: 0,
};

const SECTION: FiqhSection = {
  branch: 'hanafi',
  status: 'answered',
  quotes: [
    {
      number: 1,
      quote: 'نص تجريبي — ليس حكمًا',
      passage_id: 'placeholder-1',
      citation: 'كتاب تجريبي',
      book: 'كتاب تجريبي',
      author: 'مؤلف تجريبي',
      volume: null,
      page_start: null,
      page_end: null,
      url: 'https://example.invalid/placeholder',
      focus: null,
      links: [],
    },
  ],
  nearest: [],
  nearest_passages: [],
  error: null,
  counts: { dropped: 0, rejected: 0 },
};

// A partial answer: quotes ready, summary still pending (docs/plans/fiqh-two-part-answer.md).
const PARTIAL_ANSWER: NonNullable<FiqhRun['answer']> = {
  ...ANSWER,
  sections: [SECTION],
  summary_pending: true,
  pending_sections: [],
  focus_pending: false,
};

const SUMMARY = { sentences: [{ text: 'نص تجريبي — ليس حكمًا', cites: [1] }] };

async function typeAndAsk(view: { result: { current: ReturnType<typeof useFiqhQuestion> } }, text = QUESTION) {
  await act(async () => {
    view.result.current.setText(text);
  });
  await act(async () => {
    void view.result.current.ask();
  });
}

describe('useFiqhQuestion', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.resetAllMocks();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('starts idle with no text and an ask that is not allowed yet', async () => {
    const view = await renderHook(() => useFiqhQuestion());

    expect(view.result.current.state).toEqual({
      phase: 'idle',
      question: '',
      run: null,
      error: null,
      summaryOutcome: null,
    });
    expect(view.result.current.canAsk).toBe(false);
    expect(view.result.current.busy).toBe(false);
  });

  it('keeps a question under three characters out of the request', async () => {
    const view = await renderHook(() => useFiqhQuestion());

    await typeAndAsk(view, 'ab');

    expect(mockStart).not.toHaveBeenCalled();
    expect(view.result.current.canAsk).toBe(false);
  });

  it('polls every two seconds until the run is done, then shows the answer', async () => {
    mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
    mockFetch
      .mockResolvedValueOnce({ kind: 'run', run: run({ status: 'running', progress: [{ stage: 'retrieve', branch: 'hanafi', at_ms: 10 }] }) })
      .mockResolvedValueOnce({ kind: 'run', run: run({ status: 'done', answer: ANSWER }) });
    const view = await renderHook(() => useFiqhQuestion());

    await typeAndAsk(view);
    expect(view.result.current.state.phase).toBe('polling');
    expect(view.result.current.busy).toBe(true);

    await act(async () => {
      await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
    });
    expect(view.result.current.state.phase).toBe('polling');
    expect(view.result.current.state.run?.progress).toHaveLength(1);
    expect(mockFetch).toHaveBeenLastCalledWith('run-1');

    await act(async () => {
      await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
    });
    expect(view.result.current.state.phase).toBe('done');
    expect(view.result.current.state.run?.answer).toEqual(ANSWER);
    expect(view.result.current.busy).toBe(false);
    expect(view.result.current.state.question).toBe(QUESTION);
  });

  it('shows busy when the service queue is full (429)', async () => {
    mockStart.mockResolvedValue({ kind: 'busy' });
    const view = await renderHook(() => useFiqhQuestion());

    await typeAndAsk(view);

    expect(view.result.current.state).toMatchObject({ phase: 'error', error: 'busy' });
  });

  it('shows disabled when the preview is off on the server (404)', async () => {
    mockStart.mockResolvedValue({ kind: 'disabled' });
    const view = await renderHook(() => useFiqhQuestion());

    await typeAndAsk(view);

    expect(view.result.current.state).toMatchObject({ phase: 'error', error: 'disabled' });
  });

  it('keeps the typed text when the phone is offline', async () => {
    mockStart.mockResolvedValue({ kind: 'offline' });
    const view = await renderHook(() => useFiqhQuestion());

    await typeAndAsk(view);

    expect(view.result.current.state).toMatchObject({ phase: 'error', error: 'offline', question: QUESTION });
    expect(view.result.current.text).toBe(QUESTION);
  });

  it('stops polling and keeps the text when the connection drops mid-run', async () => {
    mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
    mockFetch.mockResolvedValue({ kind: 'offline' });
    const view = await renderHook(() => useFiqhQuestion());

    await typeAndAsk(view);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
    });

    expect(view.result.current.state).toMatchObject({ phase: 'error', error: 'offline' });
    expect(view.result.current.text).toBe(QUESTION);
  });

  it('shows the run failure and its timeout code', async () => {
    mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
    mockFetch.mockResolvedValue({ kind: 'run', run: run({ status: 'failed', error_code: 'timeout' }) });
    const view = await renderHook(() => useFiqhQuestion());

    await typeAndAsk(view);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
    });

    expect(view.result.current.state).toMatchObject({ phase: 'error', error: 'timeout' });
  });

  it('shows failed for a run_failed code', async () => {
    mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
    mockFetch.mockResolvedValue({ kind: 'run', run: run({ status: 'failed', error_code: 'run_failed' }) });
    const view = await renderHook(() => useFiqhQuestion());

    await typeAndAsk(view);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
    });

    expect(view.result.current.state).toMatchObject({ phase: 'error', error: 'failed' });
  });

  it('gives up after five minutes of polling', async () => {
    mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
    mockFetch.mockResolvedValue({ kind: 'run', run: run({ status: 'running' }) });
    const view = await renderHook(() => useFiqhQuestion());

    await typeAndAsk(view);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(GIVE_UP_MS + POLL_INTERVAL_MS);
    });

    expect(view.result.current.state).toMatchObject({ phase: 'error', error: 'timeout' });
    expect(view.result.current.text).toBe(QUESTION);
  });

  it('treats a run that disappeared (404 on the run) as failed', async () => {
    mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
    mockFetch.mockResolvedValue({ kind: 'lost' });
    const view = await renderHook(() => useFiqhQuestion());

    await typeAndAsk(view);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
    });

    expect(view.result.current.state).toMatchObject({ phase: 'error', error: 'failed' });
  });

  it('a new question resets the state and the text', async () => {
    mockStart.mockResolvedValue({ kind: 'busy' });
    const view = await renderHook(() => useFiqhQuestion());
    await typeAndAsk(view);

    await act(async () => {
      view.result.current.reset();
    });

    expect(view.result.current.state).toEqual({
      phase: 'idle',
      question: '',
      run: null,
      error: null,
      summaryOutcome: null,
    });
    expect(view.result.current.text).toBe('');
  });

  it('ignores a late result after a reset', async () => {
    mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
    mockFetch.mockResolvedValue({ kind: 'run', run: run({ status: 'done', answer: ANSWER }) });
    const view = await renderHook(() => useFiqhQuestion());
    await typeAndAsk(view);

    await act(async () => {
      view.result.current.reset();
    });
    await act(async () => {
      await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS * 2);
    });

    expect(view.result.current.state.phase).toBe('idle');
    expect(mockFetch).not.toHaveBeenCalled();
  });

  describe('allSections option', () => {
    it('passes allSections true to startQuestion and keeps it on the state', async () => {
      mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
      mockFetch.mockResolvedValue({ kind: 'run', run: run({ status: 'running' }) });
      const view = await renderHook(() => useFiqhQuestion());

      await act(async () => {
        void view.result.current.ask(QUESTION, undefined, { allSections: true });
      });

      expect(mockStart).toHaveBeenCalledWith(QUESTION, undefined, { allSections: true });
      expect(view.result.current.state.allSections).toBe(true);
    });

    it('passes allSections false when the option is absent', async () => {
      mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
      mockFetch.mockResolvedValue({ kind: 'run', run: run({ status: 'running' }) });
      const view = await renderHook(() => useFiqhQuestion());

      await typeAndAsk(view);

      expect(mockStart).toHaveBeenCalledWith(QUESTION, undefined, { allSections: false });
      expect(view.result.current.state.allSections).toBe(false);
    });
  });

  describe('mode and sources options (ADR 0114)', () => {
    it('passes the mode and the sources to startQuestion and keeps them on the state', async () => {
      mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
      mockFetch.mockResolvedValue({ kind: 'run', run: run({ status: 'running' }) });
      const view = await renderHook(() => useFiqhQuestion());
      const sources = { branches: ['hanafi' as const, 'fatwas' as const] };

      await act(async () => {
        void view.result.current.ask(QUESTION, undefined, { mode: 'fast', sources });
      });

      expect(mockStart).toHaveBeenCalledWith(QUESTION, undefined, { allSections: false, mode: 'fast', sources });
      expect(view.result.current.state.mode).toBe('fast');
      expect(view.result.current.state.sources).toEqual(sources);
    });

    it('sends no mode or sources when the options are absent', async () => {
      mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
      mockFetch.mockResolvedValue({ kind: 'run', run: run({ status: 'running' }) });
      const view = await renderHook(() => useFiqhQuestion());

      await typeAndAsk(view);

      expect(mockStart).toHaveBeenCalledWith(QUESTION, undefined, { allSections: false });
      expect(mockStart.mock.calls[0]?.[2]?.mode).toBeUndefined();
    });
  });

  describe('two-part answer (partial run)', () => {
    it('enters answering with the quotes and keeps polling every two seconds', async () => {
      mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
      mockFetch.mockResolvedValue({ kind: 'run', run: run({ status: 'partial', answer: PARTIAL_ANSWER }) });
      const view = await renderHook(() => useFiqhQuestion());

      await typeAndAsk(view);
      await act(async () => {
        await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
      });

      expect(view.result.current.state.phase).toBe('answering');
      expect(view.result.current.state.summaryOutcome).toBe('pending');
      expect(view.result.current.state.run?.answer).toEqual(PARTIAL_ANSWER);
      expect(view.result.current.busy).toBe(true);
      expect(mockFetch).toHaveBeenCalledTimes(1);

      await act(async () => {
        await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
      });

      expect(mockFetch).toHaveBeenCalledTimes(2);
      expect(view.result.current.state.phase).toBe('answering');
    });

    it('moves to done as shown when the summary arrives, with the same sections', async () => {
      mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
      mockFetch
        .mockResolvedValueOnce({ kind: 'run', run: run({ status: 'partial', answer: PARTIAL_ANSWER }) })
        .mockResolvedValueOnce({
          kind: 'run',
          run: run({
            status: 'done',
            answer: { ...ANSWER, summary: SUMMARY, sections: [SECTION], summary_pending: false },
          }),
        });
      const view = await renderHook(() => useFiqhQuestion());

      await typeAndAsk(view);
      await act(async () => {
        await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS * 2);
      });

      expect(view.result.current.state.phase).toBe('done');
      expect(view.result.current.state.summaryOutcome).toBe('shown');
      expect(view.result.current.state.error).toBeNull();
      expect(view.result.current.state.run?.answer?.sections).toEqual(PARTIAL_ANSWER.sections);
      expect(view.result.current.busy).toBe(false);
    });

    it('moves to done as dropped when the summary was dropped', async () => {
      mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
      mockFetch
        .mockResolvedValueOnce({ kind: 'run', run: run({ status: 'partial', answer: PARTIAL_ANSWER }) })
        .mockResolvedValueOnce({
          kind: 'run',
          run: run({ status: 'done', answer: { ...ANSWER, summary_dropped: true, sections: [SECTION] } }),
        });
      const view = await renderHook(() => useFiqhQuestion());

      await typeAndAsk(view);
      await act(async () => {
        await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS * 2);
      });

      expect(view.result.current.state).toMatchObject({ phase: 'done', summaryOutcome: 'dropped', error: null });
    });

    it('moves to done as none when the run ends with neither a summary nor a drop', async () => {
      mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
      mockFetch
        .mockResolvedValueOnce({ kind: 'run', run: run({ status: 'partial', answer: PARTIAL_ANSWER }) })
        .mockResolvedValueOnce({ kind: 'run', run: run({ status: 'done', answer: { ...ANSWER, sections: [SECTION] } }) });
      const view = await renderHook(() => useFiqhQuestion());

      await typeAndAsk(view);
      await act(async () => {
        await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS * 2);
      });

      expect(view.result.current.state).toMatchObject({ phase: 'done', summaryOutcome: 'none', error: null });
    });

    it('keeps the quotes and ends as unknown when the connection drops during answering', async () => {
      mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
      mockFetch
        .mockResolvedValueOnce({ kind: 'run', run: run({ status: 'partial', answer: PARTIAL_ANSWER }) })
        .mockResolvedValueOnce({ kind: 'offline' });
      const view = await renderHook(() => useFiqhQuestion());

      await typeAndAsk(view);
      await act(async () => {
        await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS * 2);
      });

      expect(view.result.current.state).toMatchObject({ phase: 'done', summaryOutcome: 'unknown', error: null });
      expect(view.result.current.state.run?.answer).toEqual(PARTIAL_ANSWER);
      expect(view.result.current.text).toBe(QUESTION);
    });

    it('keeps the quotes and ends as unknown when the run is lost during answering', async () => {
      mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
      mockFetch
        .mockResolvedValueOnce({ kind: 'run', run: run({ status: 'partial', answer: PARTIAL_ANSWER }) })
        .mockResolvedValueOnce({ kind: 'lost' });
      const view = await renderHook(() => useFiqhQuestion());

      await typeAndAsk(view);
      await act(async () => {
        await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS * 2);
      });

      expect(view.result.current.state).toMatchObject({ phase: 'done', summaryOutcome: 'unknown', error: null });
      expect(view.result.current.state.run?.answer).toEqual(PARTIAL_ANSWER);
    });

    it('keeps the quotes and ends as unknown at the five-minute give-up during answering', async () => {
      mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
      mockFetch.mockResolvedValue({ kind: 'run', run: run({ status: 'partial', answer: PARTIAL_ANSWER }) });
      const view = await renderHook(() => useFiqhQuestion());

      await typeAndAsk(view);
      await act(async () => {
        await jest.advanceTimersByTimeAsync(GIVE_UP_MS + POLL_INTERVAL_MS);
      });

      expect(view.result.current.state).toMatchObject({ phase: 'done', summaryOutcome: 'unknown', error: null });
      expect(view.result.current.state.run?.answer).toEqual(PARTIAL_ANSWER);
    });

    it('ignores a late result that arrives after a reset during answering', async () => {
      const late: { resolve?: (result: RunResult) => void } = {};
      mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
      mockFetch
        .mockResolvedValueOnce({ kind: 'run', run: run({ status: 'partial', answer: PARTIAL_ANSWER }) })
        .mockReturnValueOnce(
          new Promise<RunResult>((resolve) => {
            late.resolve = resolve;
          }),
        );
      const view = await renderHook(() => useFiqhQuestion());

      await typeAndAsk(view);
      await act(async () => {
        await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
      });
      await act(async () => {
        await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
      });
      expect(mockFetch).toHaveBeenCalledTimes(2);

      await act(async () => {
        view.result.current.reset();
      });
      await act(async () => {
        late.resolve?.({ kind: 'run', run: run({ status: 'done', answer: ANSWER }) });
      });

      expect(view.result.current.state).toEqual({
        phase: 'idle',
        question: '',
        run: null,
        error: null,
        summaryOutcome: null,
      });
    });

    it('treats a partial run without an answer as failed', async () => {
      mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
      mockFetch.mockResolvedValue({ kind: 'run', run: run({ status: 'partial', answer: null }) });
      const view = await renderHook(() => useFiqhQuestion());

      await typeAndAsk(view);
      await act(async () => {
        await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
      });

      expect(view.result.current.state).toMatchObject({ phase: 'error', error: 'failed', summaryOutcome: null });
      expect(view.result.current.text).toBe(QUESTION);
    });
  });
});
