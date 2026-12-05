// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { act, renderHook } from '@testing-library/react-native';

import { fetchRun, startQuestion, type FiqhRun } from '../api/fiqh-api';

import { GIVE_UP_MS, POLL_INTERVAL_MS, useFiqhQuestion } from './useFiqhQuestion';

jest.mock('../api/fiqh-api', () => ({ fetchRun: jest.fn(), startQuestion: jest.fn() }));

const mockStart = startQuestion as jest.MockedFunction<typeof startQuestion>;
const mockFetch = fetchRun as jest.MockedFunction<typeof fetchRun>;

// Placeholder text only: never a real question or ruling (ADR 0106).
const QUESTION = 'نص تجريبي — ليس سؤالًا';

function run(overrides: Partial<FiqhRun>): FiqhRun {
  return { id: 'run-1', status: 'running', progress: [], answer: null, error_code: null, ...overrides };
}

const ANSWER: NonNullable<FiqhRun['answer']> = {
  question: QUESTION,
  summary: null,
  summary_dropped: false,
  sections: [],
  elapsed_seconds: 1,
  api_requests: 0,
};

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

    expect(view.result.current.state).toEqual({ phase: 'idle', question: '', run: null, error: null });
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

    expect(view.result.current.state).toEqual({ phase: 'idle', question: '', run: null, error: null });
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
});
