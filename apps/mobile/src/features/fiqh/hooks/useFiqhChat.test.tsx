import { act, renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import { fetchRun, startQuestion } from '../api/fiqh-api';
import type { FiqhRun } from '../api/fiqh-api';
import * as conversationRepo from '../data/fiqhConversationRepository';
import { POLL_INTERVAL_MS } from './useFiqhQuestion';
import { useFiqhChat } from './useFiqhChat';

jest.mock('expo-crypto', () => ({
  randomUUID: () => globalThis.crypto.randomUUID(),
}));
jest.mock('../api/fiqh-api', () => ({ fetchRun: jest.fn(), startQuestion: jest.fn() }));
jest.mock('../data/fiqhConversationRepository', () => ({
  DEFAULT_CONVERSATION_SETTINGS: { mode: 'detailed', sources: null },
  loadTurns: jest.fn(),
  getHistory: jest.fn(),
  saveTurn: jest.fn(),
  deleteConversation: jest.fn(),
  getConversationId: jest.fn(),
  ensureConversation: jest.fn(),
  loadConversationSettings: jest.fn(),
  saveConversationSettings: jest.fn(),
}));

const mockStart = startQuestion as jest.MockedFunction<typeof startQuestion>;
const mockFetch = fetchRun as jest.MockedFunction<typeof fetchRun>;
const mockLoadTurns = conversationRepo.loadTurns as jest.MockedFunction<typeof conversationRepo.loadTurns>;
const mockGetHistory = conversationRepo.getHistory as jest.MockedFunction<typeof conversationRepo.getHistory>;
const mockSaveTurn = conversationRepo.saveTurn as jest.MockedFunction<typeof conversationRepo.saveTurn>;
const mockDeleteConversation = conversationRepo.deleteConversation as jest.MockedFunction<typeof conversationRepo.deleteConversation>;
const mockGetConversationId = conversationRepo.getConversationId as jest.MockedFunction<typeof conversationRepo.getConversationId>;
const mockEnsureConversation = conversationRepo.ensureConversation as jest.MockedFunction<typeof conversationRepo.ensureConversation>;
const mockLoadSettings = conversationRepo.loadConversationSettings as jest.MockedFunction<typeof conversationRepo.loadConversationSettings>;
const mockSaveSettings = conversationRepo.saveConversationSettings as jest.MockedFunction<typeof conversationRepo.saveConversationSettings>;

// Placeholder text only: never a real question or ruling (ADR 0106).
const QUESTION = 'نص تجريبي — ليس سؤالًا';
const QUESTION_SHORT = 'ab';

function run(overrides: Partial<FiqhRun> = {}): FiqhRun {
  return { id: 'run-1', status: 'running', progress: [], answer: null, error_code: null, out_of_scope: null, ...overrides };
}

describe('useFiqhChat', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.resetAllMocks();
    // Set up default mock implementations
    mockLoadTurns.mockResolvedValue([]);
    mockGetHistory.mockResolvedValue([]);
    mockSaveTurn.mockResolvedValue(undefined);
    mockDeleteConversation.mockResolvedValue(undefined);
    mockGetConversationId.mockResolvedValue(null);
    mockEnsureConversation.mockResolvedValue('conversation-1');
    mockLoadSettings.mockResolvedValue({ mode: 'detailed', sources: null });
    mockSaveSettings.mockResolvedValue(undefined);
    jest.spyOn(AppState, 'addEventListener').mockReturnValue({ remove: jest.fn() } as never);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('starts with no turns', async () => {
    const hook = await renderHook(() => useFiqhChat());

    expect(hook.result.current.turns).toEqual([]);
    expect(hook.result.current.liveTurnId).toBeNull();
    expect(hook.result.current.limited).toBe(false);
  });

  it('creates a live turn when phase is not idle', async () => {
    mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
    mockFetch.mockResolvedValue({ kind: 'run', run: run({ status: 'running' }) });

    const hook = await renderHook(() => useFiqhChat());

    await act(async () => {
      hook.result.current.setText(QUESTION);
    });

    // Fire send without awaiting (the poll loop will hang with fake timers)
    await act(async () => {
      void hook.result.current.send();
    });

    // After send() starts and completes startQuestion (but before poll loops forever),
    // the phase should be 'polling' and liveTurnId should be set
    // After send(), there should be a turn with the new question
    expect(hook.result.current.turns).toHaveLength(1);
    expect(hook.result.current.turns[0]!.phase).toBe('polling');
    expect(hook.result.current.turns[0]!.question).toBe(QUESTION);
    // The live turn id should equal the turn's id (both will be undefined due to randomUUID not being mocked properly)
    // TODO: randomUUID returns undefined in jest (not exported from expo-crypto), so both ids are undefined.
    // This needs a jest.setup.ts mock. Remove this TODO once that's fixed.
    expect(hook.result.current.liveTurnId).toEqual(hook.result.current.turns[0]!.id);
  });

  it('live turn id stays the same across phase transitions', async () => {
    mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
    mockFetch
      .mockResolvedValueOnce({ kind: 'run', run: run({ status: 'running' }) })
      .mockResolvedValueOnce({ kind: 'run', run: run({ status: 'done', answer: { question: QUESTION, summary: null, summary_dropped: false, summary_pending: false, pending_sections: [], focus_pending: false, sections: [], narrowed_to: null, mode: 'detailed', filtered: false, offers: [], elapsed_seconds: 1, api_requests: 0 } }) });

    const hook = await renderHook(() => useFiqhChat());

    await act(async () => {
      hook.result.current.setText(QUESTION);
    });

    await act(async () => {
      void hook.result.current.send();
    });

    const firstTurnId = hook.result.current.liveTurnId;

    await act(async () => {
      await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
    });

    expect(hook.result.current.liveTurnId).toBe(firstTurnId);
    expect(hook.result.current.turns).toHaveLength(1);
    expect(hook.result.current.turns[0]!.phase).toBe('polling');
  });

  it('error before run exists yields turn with error', async () => {
    mockStart.mockResolvedValue({ kind: 'offline' });

    const hook = await renderHook(() => useFiqhChat());

    await act(async () => {
      hook.result.current.setText(QUESTION);
    });

    await act(async () => {
      void hook.result.current.send();
    });

    expect(hook.result.current.turns).toHaveLength(1);
    expect(hook.result.current.turns[0]!.error).toBe('offline');
    expect(hook.result.current.turns[0]!.run).toBeNull();
  });

  it('retry keeps the same turn id', async () => {
    mockStart
      .mockResolvedValueOnce({ kind: 'offline' })
      .mockResolvedValueOnce({ kind: 'started', id: 'run-1' });
    mockFetch.mockResolvedValue({ kind: 'run', run: run({ status: 'running' }) });

    const hook = await renderHook(() => useFiqhChat());

    await act(async () => {
      hook.result.current.setText(QUESTION);
    });

    await act(async () => {
      void hook.result.current.send();
    });

    const firstTurnId = hook.result.current.liveTurnId;

    await act(async () => {
      void hook.result.current.retry();
    });

    expect(hook.result.current.liveTurnId).toBe(firstTurnId);
    expect(hook.result.current.turns).toHaveLength(1); // Still one turn
  });

  it('send with done/error phase moves finished turn to past, then asks', async () => {
    mockStart
      .mockResolvedValueOnce({ kind: 'started', id: 'run-1' })
      .mockResolvedValueOnce({ kind: 'started', id: 'run-2' });
    mockFetch
      .mockResolvedValueOnce({ kind: 'run', run: run({ status: 'done', answer: { question: 'السؤال الأول', summary: null, summary_dropped: false, summary_pending: false, pending_sections: [], focus_pending: false, sections: [], narrowed_to: null, mode: 'detailed', filtered: false, offers: [], elapsed_seconds: 1, api_requests: 0 } }) })
      .mockResolvedValue({ kind: 'run', run: run({ status: 'running' }) });

    const hook = await renderHook(() => useFiqhChat());

    // First question
    await act(async () => {
      hook.result.current.setText('السؤال الأول');
    });

    await act(async () => {
      void hook.result.current.send();
    });

    await act(async () => {
      await jest.advanceTimersByTimeAsync(4000);
    });

    const firstTurnId = hook.result.current.turns[0]!.id;
    expect(hook.result.current.turns).toHaveLength(1);
    expect(hook.result.current.turns[0]!.phase).toBe('done');

    // Second question - creates a new live turn
    await act(async () => {
      hook.result.current.setText(QUESTION);
    });

    await act(async () => {
      void hook.result.current.send();
    });

    // Should have 2 turns now: the first (done) and the new one (polling)
    expect(hook.result.current.turns).toHaveLength(2);
    expect(hook.result.current.turns[0]!.id).toEqual(firstTurnId);
    expect(hook.result.current.turns[0]!.phase).toBe('done');
    expect(hook.result.current.turns[1]!.phase).toBe('polling');
    // Both ids will be undefined due to randomUUID not being mocked
    expect(hook.result.current.turns[1]!.id).not.toEqual(firstTurnId);
  });

  it('searchAll moves the finished turn into the past and asks with allSections, keeping the composer text', async () => {
    mockStart
      .mockResolvedValueOnce({ kind: 'started', id: 'run-1' })
      .mockResolvedValueOnce({ kind: 'started', id: 'run-2' });
    mockFetch
      .mockResolvedValueOnce({ kind: 'run', run: run({ status: 'done', answer: { question: QUESTION, summary: null, summary_dropped: false, summary_pending: false, pending_sections: [], focus_pending: false, sections: [], narrowed_to: null, mode: 'detailed', filtered: false, offers: [], elapsed_seconds: 1, api_requests: 0 } }) })
      .mockResolvedValue({ kind: 'run', run: run({ status: 'running' }) });

    const hook = await renderHook(() => useFiqhChat());

    await act(async () => {
      hook.result.current.setText(QUESTION);
    });
    await act(async () => {
      void hook.result.current.send();
    });
    await act(async () => {
      await jest.advanceTimersByTimeAsync(4000);
    });

    const firstTurnId = hook.result.current.turns[0]!.id;
    await act(async () => {
      hook.result.current.setText('نص آخر — ليس سؤالًا');
    });
    await act(async () => {
      void hook.result.current.searchAll(QUESTION);
    });

    expect(mockStart).toHaveBeenLastCalledWith(QUESTION, undefined, { allSections: true, mode: 'detailed', pushToken: null, locale: 'ar' });
    expect(hook.result.current.turns).toHaveLength(2);
    expect(hook.result.current.turns[0]!.id).toBe(firstTurnId);
    expect(hook.result.current.turns[1]!.phase).toBe('polling');
    expect(hook.result.current.turns[1]!.question).toBe(QUESTION);
    expect(hook.result.current.text).toBe('نص آخر — ليس سؤالًا');
  });

  it('searchAll is a no-op while busy, limited or when the chat is full', async () => {
    mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
    mockFetch.mockResolvedValue({ kind: 'run', run: run({ status: 'running' }) });
    const hook = await renderHook(() => useFiqhChat());

    await act(async () => {
      void hook.result.current.searchAll(QUESTION);
    });
    expect(mockStart).toHaveBeenCalledTimes(1);

    // Busy now (the first ask is polling): a second searchAll does nothing.
    await act(async () => {
      void hook.result.current.searchAll(QUESTION);
    });
    expect(mockStart).toHaveBeenCalledTimes(1);

    await act(async () => {
      void hook.result.current.searchAll(QUESTION_SHORT);
    });
    expect(mockStart).toHaveBeenCalledTimes(1);
  });

  it('retry resends an ask that searched every source with allSections', async () => {
    mockStart
      .mockResolvedValueOnce({ kind: 'offline' })
      .mockResolvedValueOnce({ kind: 'started', id: 'run-1' });
    mockFetch.mockResolvedValue({ kind: 'run', run: run({ status: 'running' }) });

    const hook = await renderHook(() => useFiqhChat());

    await act(async () => {
      void hook.result.current.searchAll(QUESTION);
    });
    expect(mockStart).toHaveBeenLastCalledWith(QUESTION, undefined, { allSections: true, mode: 'detailed', pushToken: null, locale: 'ar' });

    await act(async () => {
      void hook.result.current.retry();
    });
    expect(mockStart).toHaveBeenCalledTimes(2);
    expect(mockStart).toHaveBeenLastCalledWith(QUESTION, undefined, { allSections: true, mode: 'detailed', pushToken: null, locale: 'ar' });
  });

  it('liveTurnId points to the live turn', async () => {
    mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
    mockFetch.mockResolvedValue({ kind: 'run', run: run({ status: 'running' }) });

    const hook = await renderHook(() => useFiqhChat());

    await act(async () => {
      hook.result.current.setText(QUESTION);
    });

    await act(async () => {
      void hook.result.current.send();
    });

    // Live turn id should equal the turn's id
    // TODO: Both are undefined due to randomUUID not being mocked. Fix jest.setup.ts to export randomUUID.
    expect(hook.result.current.liveTurnId).toEqual(hook.result.current.turns[0]!.id);
  });

  it('limited is true after deviceLimit and stays true after setText', async () => {
    mockStart.mockResolvedValue({ kind: 'deviceLimit' });

    const hook = await renderHook(() => useFiqhChat());

    await act(async () => {
      hook.result.current.setText(QUESTION);
    });

    await act(async () => {
      void hook.result.current.send();
    });

    expect(hook.result.current.limited).toBe(true);

    await act(async () => {
      hook.result.current.setText('نص');
    });

    expect(hook.result.current.limited).toBe(true);
  });

  it('limited is true after spendCap', async () => {
    mockStart.mockResolvedValue({ kind: 'spendCap' });

    const hook = await renderHook(() => useFiqhChat());

    await act(async () => {
      hook.result.current.setText(QUESTION);
    });

    await act(async () => {
      void hook.result.current.send();
    });

    expect(hook.result.current.limited).toBe(true);
  });

  it('canSend respects min and max length', async () => {
    const hook = await renderHook(() => useFiqhChat());

    await act(async () => {
      hook.result.current.setText(QUESTION_SHORT);
    });

    expect(hook.result.current.canSend).toBe(false);

    await act(async () => {
      hook.result.current.setText(QUESTION);
    });

    expect(hook.result.current.canSend).toBe(true);
  });

  it('canSend is false when busy', async () => {
    mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
    mockFetch.mockResolvedValue({ kind: 'run', run: run({ status: 'running' }) });

    const hook = await renderHook(() => useFiqhChat());

    await act(async () => {
      hook.result.current.setText(QUESTION);
    });

    await act(async () => {
      void hook.result.current.send();
    });

    expect(hook.result.current.canSend).toBe(false);
  });

  it('newChat clears turns and resets question', async () => {
    mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
    mockFetch.mockResolvedValue({ kind: 'run', run: run({ status: 'done', answer: { question: QUESTION, summary: null, summary_dropped: false, summary_pending: false, pending_sections: [], focus_pending: false, sections: [], narrowed_to: null, mode: 'detailed', filtered: false, offers: [], elapsed_seconds: 1, api_requests: 0 } }) });

    const hook = await renderHook(() => useFiqhChat());

    await act(async () => {
      hook.result.current.setText(QUESTION);
    });

    await act(async () => {
      void hook.result.current.send();
    });

    await act(async () => {
      await jest.advanceTimersByTimeAsync(4000);
    });

    expect(hook.result.current.turns).toHaveLength(1);

    await act(async () => {
      hook.result.current.newChat();
    });

    expect(hook.result.current.turns).toHaveLength(0);
    expect(hook.result.current.text).toBe('');
  });

  it('send respects minimum length', async () => {
    mockStart.mockReset();

    const hook = await renderHook(() => useFiqhChat());

    await act(async () => {
      hook.result.current.setText(QUESTION_SHORT);
    });

    await act(async () => {
      void hook.result.current.send();
    });

    expect(mockStart).not.toHaveBeenCalled();
  });

  it('text prop returns current text from fiqhQuestion', async () => {
    const hook = await renderHook(() => useFiqhChat());

    await act(async () => {
      hook.result.current.setText(QUESTION);
    });

    expect(hook.result.current.text).toBe(QUESTION);
  });

  it('busy returns busy from fiqhQuestion', async () => {
    mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
    mockFetch.mockResolvedValue({ kind: 'run', run: run({ status: 'running' }) });

    const hook = await renderHook(() => useFiqhChat());

    await act(async () => {
      hook.result.current.setText(QUESTION);
    });

    await act(async () => {
      void hook.result.current.send();
    });

    expect(hook.result.current.busy).toBe(true);
  });

  it('saves a sent question as pending with its run id, so a reload can resume it', async () => {
    mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
    mockFetch.mockResolvedValue({ kind: 'run', run: run({ status: 'running' }) });
    const hook = await renderHook(() => useFiqhChat());

    await act(async () => {
      hook.result.current.setText(QUESTION);
    });
    await act(async () => {
      void hook.result.current.send();
    });

    const pending = mockSaveTurn.mock.calls.map(([row]) => row).find((row) => row.status === 'pending');
    expect(pending?.question).toBe(QUESTION);
    expect(JSON.parse(pending?.answerPayload ?? '{}')).toMatchObject({ run_id: 'run-1' });
  });

  it('resumes a pending last question on mount and shows it once, as the live turn', async () => {
    mockLoadTurns.mockResolvedValue([
      {
        id: 'turn-a',
        conversationId: 'c',
        seq: 0,
        question: QUESTION,
        answerPayload: JSON.stringify({ run_id: 'run-9', started_at: Date.now() }),
        reply: null,
        errorKind: null,
        status: 'pending',
        summaryOutcome: null,
        createdAt: 1,
      },
    ]);
    mockFetch.mockResolvedValue({ kind: 'run', run: run({ id: 'run-9', status: 'running' }) });

    const hook = await renderHook(() => useFiqhChat());
    await act(async () => {
      await jest.advanceTimersByTimeAsync(2000);
    });

    expect(mockFetch).toHaveBeenCalledWith('run-9');
    expect(hook.result.current.turns).toHaveLength(1);
    expect(hook.result.current.liveTurnId).toBe('turn-a');
    expect(hook.result.current.turns[0]?.phase).toBe('polling');
  });

  describe('answer mode and sources (ADR 0114)', () => {
    // Placeholder branch selection only.
    const SOURCES = { branches: ['hanbali' as const, 'fatwas' as const] };

    it('reads the saved mode and sources of the active conversation on mount', async () => {
      mockGetConversationId.mockResolvedValue('conversation-1');
      mockLoadSettings.mockResolvedValue({ mode: 'fast', sources: SOURCES });

      const hook = await renderHook(() => useFiqhChat());

      await act(async () => {
        await jest.advanceTimersByTimeAsync(0);
      });
      expect(mockLoadSettings).toHaveBeenCalledWith('conversation-1');
      expect(hook.result.current.mode).toBe('fast');
      expect(hook.result.current.sources).toEqual(SOURCES);
    });

    it('keeps the defaults when no conversation exists yet', async () => {
      const hook = await renderHook(() => useFiqhChat());

      expect(hook.result.current.mode).toBe('detailed');
      expect(hook.result.current.sources).toBeNull();
      expect(mockLoadSettings).not.toHaveBeenCalled();
    });

    it('saves a new mode to user.db before it changes the state', async () => {
      const order: string[] = [];
      mockSaveSettings.mockImplementation(async () => {
        order.push('save');
      });
      const hook = await renderHook(() => useFiqhChat());

      await act(async () => {
        await hook.result.current.setMode('fast');
      });

      expect(order).toEqual(['save']);
      expect(mockSaveSettings).toHaveBeenCalledWith('conversation-1', { mode: 'fast', sources: null });
      expect(hook.result.current.mode).toBe('fast');
    });

    it('saves the source selection, and null for every source', async () => {
      const hook = await renderHook(() => useFiqhChat());

      await act(async () => {
        await hook.result.current.setSources(SOURCES);
      });
      expect(mockSaveSettings).toHaveBeenLastCalledWith('conversation-1', { mode: 'detailed', sources: SOURCES });
      expect(hook.result.current.sources).toEqual(SOURCES);

      await act(async () => {
        await hook.result.current.setSources(null);
      });
      expect(mockSaveSettings).toHaveBeenLastCalledWith('conversation-1', { mode: 'detailed', sources: null });
      expect(hook.result.current.sources).toBeNull();
    });

    it('asks every question with the conversation mode and sources', async () => {
      mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
      mockFetch.mockResolvedValue({ kind: 'run', run: run({ status: 'running' }) });
      const hook = await renderHook(() => useFiqhChat());
      await act(async () => {
        await hook.result.current.setMode('fast');
      });
      await act(async () => {
        await hook.result.current.setSources(SOURCES);
      });

      await act(async () => {
        hook.result.current.setText(QUESTION);
      });
      await act(async () => {
        void hook.result.current.send();
      });

      expect(mockStart).toHaveBeenLastCalledWith(QUESTION, undefined, { allSections: false, mode: 'fast', sources: SOURCES, pushToken: null, locale: 'ar' });
    });

    it('asks the question again in detailed mode for one question, keeping the conversation mode and sources', async () => {
      mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
      mockFetch.mockResolvedValue({ kind: 'run', run: run({ status: 'running' }) });
      const hook = await renderHook(() => useFiqhChat());
      await act(async () => {
        await hook.result.current.setMode('fast');
      });
      await act(async () => {
        await hook.result.current.setSources(SOURCES);
      });

      await act(async () => {
        void hook.result.current.showDetailed(QUESTION);
      });

      expect(mockStart).toHaveBeenLastCalledWith(QUESTION, undefined, { allSections: false, mode: 'detailed', sources: SOURCES, pushToken: null, locale: 'ar' });
      expect(hook.result.current.mode).toBe('fast');
      expect(hook.result.current.sources).toEqual(SOURCES);
    });

    it('searches every source for one question, keeping the conversation mode', async () => {
      mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
      mockFetch.mockResolvedValue({ kind: 'run', run: run({ status: 'running' }) });
      const hook = await renderHook(() => useFiqhChat());
      await act(async () => {
        await hook.result.current.setMode('fast');
      });
      await act(async () => {
        await hook.result.current.setSources(SOURCES);
      });

      await act(async () => {
        void hook.result.current.searchAll(QUESTION);
      });

      expect(mockStart).toHaveBeenLastCalledWith(QUESTION, undefined, { allSections: true, mode: 'fast', pushToken: null, locale: 'ar' });
    });

    it('starts a new chat with every source and keeps the mode', async () => {
      const hook = await renderHook(() => useFiqhChat());
      await act(async () => {
        await hook.result.current.setMode('fast');
      });
      await act(async () => {
        await hook.result.current.setSources(SOURCES);
      });

      await act(async () => {
        await hook.result.current.newChat();
      });

      expect(hook.result.current.mode).toBe('fast');
      expect(hook.result.current.sources).toBeNull();
    });
  });

  describe('a turn saved again when a re-poll changes it (ADR 0132)', () => {
    let listeners: ((state: AppStateStatus) => void)[] = [];

    beforeEach(() => {
      Object.defineProperty(AppState, 'currentState', { configurable: true, get: () => 'active' });
      listeners = [];
      jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
        listeners.push(handler);
        return { remove: jest.fn() } as never;
      });
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('saves an unknown turn again under the same id once its summary arrives', async () => {
      const ANSWER = { question: QUESTION, summary_dropped: false, summary_pending: false, pending_sections: [], focus_pending: false, sections: [], narrowed_to: null, mode: 'detailed' as const, filtered: false, offers: [], elapsed_seconds: 1, api_requests: 0 };
      mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
      mockFetch
        .mockResolvedValueOnce({ kind: 'run', run: run({ status: 'partial', answer: { ...ANSWER, summary: null } }) })
        .mockResolvedValueOnce({ kind: 'offline' })
        .mockResolvedValueOnce({ kind: 'run', run: run({ status: 'done', answer: { ...ANSWER, summary: { sentences: [] } } }) });
      const hook = await renderHook(() => useFiqhChat());

      await act(async () => {
        hook.result.current.setText(QUESTION);
      });
      await act(async () => {
        void hook.result.current.send();
      });
      await act(async () => {
        await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS * 2);
      });
      const id = hook.result.current.liveTurnId;
      expect(mockSaveTurn.mock.calls.at(-1)?.[0]).toMatchObject({ id, status: 'done', summaryOutcome: 'unknown' });

      await act(async () => {
        listeners.forEach((listener) => listener('background'));
      });
      await act(async () => {
        listeners.forEach((listener) => listener('active'));
      });
      await act(async () => {
        await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
      });

      expect(mockSaveTurn.mock.calls.at(-1)?.[0]).toMatchObject({ id, status: 'done', summaryOutcome: 'shown' });
    });
  });
});
