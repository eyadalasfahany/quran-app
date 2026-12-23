// Real integration tests: mock only the API layer, render the real hooks.
import { act, cleanup, fireEvent, waitFor } from '@testing-library/react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { renderUi } from '../../../../jest/render-ui';
import { fetchRun, fetchSources, startQuestion, type FiqhRun, type FiqhSection } from '../api/fiqh-api';

import { FiqhAskScreen } from './FiqhAskScreen';

jest.mock('../data/fiqhConversationRepository', () => ({
  DEFAULT_CONVERSATION_SETTINGS: { mode: 'detailed', sources: null },
  deleteConversation: async () => undefined,
  getHistory: async () => [],
  loadTurns: async () => [],
  saveTurn: async () => undefined,
  getConversationId: async () => null,
  ensureConversation: async () => 'conversation-1',
  loadConversationSettings: async () => ({ mode: 'detailed', sources: null }),
  saveConversationSettings: async () => undefined,
}));
// The chip's window frame: native measurement does not run in jest.
jest.mock('../utils/measureAnchor', () => ({
  measureAnchor: (_view: unknown, onMeasured: (anchor: { x: number; y: number; width: number; height: number }) => void) =>
    onMeasured({ x: 250, y: 100, width: 80, height: 36 }),
}));

jest.mock('expo-crypto', () => ({
  randomUUID: () => globalThis.crypto.randomUUID(),
}));
jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return { ...actual, useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 59 }) };
});

jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual<typeof import('react-native-reanimated')>('react-native-reanimated');
  return { __esModule: true, ...actual, default: actual.default, useReducedMotion: jest.fn(() => true) };
});

// The citation sheet reads the screen's focus (useIsFocused), and this screen is rendered outside a router.
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn() },
  useIsFocused: jest.fn(() => true),
}));

jest.mock('../api/fiqh-api', () => ({
  ...jest.requireActual<typeof import('../api/fiqh-api')>('../api/fiqh-api'),
  fetchRun: jest.fn(),
  fetchSources: jest.fn(async () => null),
  startQuestion: jest.fn(),
}));

const mockStart = startQuestion as jest.MockedFunction<typeof startQuestion>;
const mockFetch = fetchRun as jest.MockedFunction<typeof fetchRun>;
const mockFetchSources = fetchSources as jest.MockedFunction<typeof fetchSources>;

// Placeholder text only: never a real question, passage or ruling (ADR 0106).
const QUESTION = 'نص تجريبي — ليس سؤالًا';
const PASSAGE = 'نص تجريبي ١ — ليس حكمًا';
const SUMMARY_SENTENCE = 'جملة تجريبية ليست حكمًا';

function run(overrides: Partial<FiqhRun> = {}): FiqhRun {
  return { id: 'run-1', status: 'running', progress: [], answer: null, error_code: null, out_of_scope: null, ...overrides };
}

function section(branch: 'hanafi' | 'maliki' | 'shafii' | 'hanbali' | 'fatwas' = 'hanafi'): FiqhSection {
  return {
    branch,
    status: branch === 'hanafi' ? 'answered' : 'none',
    quotes:
      branch === 'hanafi'
        ? [
            {
              number: 1,
              quote: PASSAGE,
              passage_id: 'p1',
              citation: 'كتاب تجريبي ٣/١٢٤',
              book: 'كتاب تجريبي',
              author: 'مؤلف تجريبي',
              volume: 3,
              page_start: 124,
              page_end: 124,
              url: 'https://example.invalid/placeholder',
              focus: null,
              links: [],
            },
          ]
        : [],
    nearest: [],
    nearest_passages: [],
    error: null,
    counts: { dropped: 0, rejected: 0 },
  };
}

describe('FiqhAskScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    jest.mocked(useReducedMotion).mockReturnValue(true);
  });

  afterEach(async () => {
    // A send press is not awaited (its polling runs on fake timers). Unmount first, so the poll loop sees it is stale,
    // then let its pending wait fire, so the press (and its act scope) ends before the next test renders.
    await cleanup();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(10_000);
    });
    jest.useRealTimers();
  });

  it('shows empty chat intro when no questions', async () => {
    const view = await renderUi(<FiqhAskScreen />);

    expect(view.getByTestId('fiqh-screen')).toBeOnTheScreen();
    expect(view.getByText(/نبحث في كتب الفقه/)).toBeOnTheScreen();
    expect(view.getByPlaceholderText('اكتب سؤالك')).toBeOnTheScreen();
    expect(view.queryByRole('button', { name: 'محادثة جديدة' })).toBeNull();
  });

  it('send button disabled when text shorter than min', async () => {
    const view = await renderUi(<FiqhAskScreen />);

    const input = view.getByPlaceholderText('اكتب سؤالك');
    await fireEvent.changeText(input, 'ab');

    const sendBtn = view.getByRole('button', { name: 'أرسل' });
    expect(sendBtn).toBeDisabled();
  });

  it('question bubble appears immediately on send, field clears, progress shows', async () => {
    mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
    mockFetch.mockResolvedValue({ kind: 'run', run: run({ status: 'running' }) });

    const view = await renderUi(<FiqhAskScreen />);

    const input = view.getByPlaceholderText('اكتب سؤالك');
    await fireEvent.changeText(input, QUESTION);

    const sendBtn = view.getByRole('button', { name: 'أرسل' });
    await fireEvent.press(sendBtn);

    await waitFor(() => {
      expect(view.getByLabelText(QUESTION)).toBeOnTheScreen();
    });

    expect(view.getByTestId('fiqh-progress')).toBeOnTheScreen();
    expect(input.props.value).toBe('');
    expect(sendBtn).toBeDisabled();
  });

  it('progress events render as one step: the latest stage', async () => {
    mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
    mockFetch.mockResolvedValue({
      kind: 'run',
      run: run({
        status: 'running',
        progress: [
          { stage: 'retrieve', branch: 'hanafi', at_ms: 100 },
          { stage: 'verify', branch: 'hanafi', at_ms: 200 },
        ],
      }),
    });

    const view = await renderUi(<FiqhAskScreen />);

    const input = view.getByPlaceholderText('اكتب سؤالك');
    await fireEvent.changeText(input, QUESTION);

    await fireEvent.press(view.getByRole('button', { name: 'أرسل' }));

    await act(async () => {
      await jest.advanceTimersByTimeAsync(2000);
    });

    // One-step progress (04fe945): only the latest event is shown, here the verify stage.
    expect(view.getByText(/أتحقق من كل نص من كتب الحنفية/)).toBeOnTheScreen();
    expect(view.queryByText(/أبحث في كتب الحنفية/)).toBeNull();
  });

  it('partial answer shows searched row and pending summary line', async () => {
    mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
    mockFetch
      .mockResolvedValueOnce({
        kind: 'run',
        run: run({
          status: 'partial',
          answer: {
            question: QUESTION,
            summary: null,
            summary_dropped: false,
            summary_pending: true,
            pending_sections: [],
            focus_pending: false,
            sections: [section('hanafi')],
            narrowed_to: null,
            mode: 'detailed',
            filtered: false,
            offers: [],
            elapsed_seconds: 5,
            api_requests: 2,
          },
        }),
      });

    const view = await renderUi(<FiqhAskScreen />);

    const input = view.getByPlaceholderText('اكتب سؤالك');
    await fireEvent.changeText(input, QUESTION);

    await fireEvent.press(view.getByRole('button', { name: 'أرسل' }));

    await act(async () => {
      await jest.advanceTimersByTimeAsync(2000);
    });

    expect(view.getByText(/بحثنا في/)).toBeOnTheScreen();
    // No judge event has come yet, so the pending step reads as summarising.
    expect(view.getByLabelText(/أكتب لك خلاصة/)).toBeOnTheScreen();
  });

  it('done with summary shown', async () => {
    mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
    mockFetch.mockResolvedValue({
      kind: 'run',
      run: run({
        status: 'done',
        progress: [],
        answer: {
          question: QUESTION,
          summary: { sentences: [{ text: SUMMARY_SENTENCE, cites: [1] }] },
          summary_dropped: false,
          summary_pending: false,
          pending_sections: [],
          focus_pending: false,
          sections: [section('hanafi')],
          narrowed_to: null,
          mode: 'detailed',
          filtered: false,
          offers: [],
          elapsed_seconds: 10,
          api_requests: 5,
        },
      }),
    });

    const view = await renderUi(<FiqhAskScreen />);

    const input = view.getByPlaceholderText('اكتب سؤالك');
    await fireEvent.changeText(input, QUESTION);

    await fireEvent.press(view.getByRole('button', { name: 'أرسل' }));

    await act(async () => {
      await jest.advanceTimersByTimeAsync(4000);
    });

    expect(view.getByText('ملخص آلي')).toBeOnTheScreen();
    // The sentence and its citation marker are one text, as in FiqhChatSummary's own test.
    expect(view.getByText(SUMMARY_SENTENCE, { exact: false })).toBeOnTheScreen();
  });

  it('summary dropped shows the dropped note', async () => {
    mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
    mockFetch.mockResolvedValue({
      kind: 'run',
      run: run({
        status: 'done',
        answer: {
          question: QUESTION,
          summary: null,
          summary_dropped: true,
          summary_pending: false,
          pending_sections: [],
          focus_pending: false,
          sections: [section('hanafi')],
          narrowed_to: null,
          mode: 'detailed',
          filtered: false,
          offers: [],
          elapsed_seconds: 10,
          api_requests: 5,
        },
      }),
    });

    const view = await renderUi(<FiqhAskScreen />);

    const input = view.getByPlaceholderText('اكتب سؤالك');
    await fireEvent.changeText(input, QUESTION);

    await fireEvent.press(view.getByRole('button', { name: 'أرسل' }));

    await act(async () => {
      await jest.advanceTimersByTimeAsync(4000);
    });

    expect(view.getByText(/لم يجتز الملخص الآلي/)).toBeOnTheScreen();
  });

  it('error offline shows bubble and error card, retry sends again', async () => {
    mockStart.mockResolvedValueOnce({ kind: 'offline' });
    mockStart.mockResolvedValueOnce({ kind: 'started', id: 'run-1' });
    mockFetch.mockResolvedValue({ kind: 'run', run: run({ status: 'done', answer: { question: QUESTION, summary: null, summary_dropped: false, summary_pending: false, pending_sections: [], focus_pending: false, sections: [], narrowed_to: null, mode: 'detailed', filtered: false, offers: [], elapsed_seconds: 1, api_requests: 0 } }) });

    const view = await renderUi(<FiqhAskScreen />);

    const input = view.getByPlaceholderText('اكتب سؤالك');
    await fireEvent.changeText(input, QUESTION);

    await fireEvent.press(view.getByRole('button', { name: 'أرسل' }));

    await waitFor(() => expect(view.getByText(/أنت غير متصل/)).toBeOnTheScreen());

    expect(view.getByLabelText(QUESTION)).toBeOnTheScreen();
    expect(view.queryByLabelText('اكتب سؤالك')).toBeNull(); // Placeholder gone, text replaced with bubble

    await fireEvent.press(view.getByRole('button', { name: 'أعد المحاولة' }));

    expect(mockStart).toHaveBeenCalledTimes(2);
  });

  it('deviceLimit disables composer, shows placeholder, no retry button', async () => {
    mockStart.mockResolvedValue({ kind: 'deviceLimit' });

    const view = await renderUi(<FiqhAskScreen />);

    const input = view.getByPlaceholderText('اكتب سؤالك');
    await fireEvent.changeText(input, QUESTION);

    await fireEvent.press(view.getByRole('button', { name: 'أرسل' }));

    await waitFor(() => expect(view.getByText(/وصلت إلى الحد اليومي/)).toBeOnTheScreen());

    const newInput = view.getByDisplayValue('');
    expect(newInput.props.editable).toBe(false);
    expect(view.getByPlaceholderText('يمكنك السؤال غدًا')).toBeOnTheScreen();
    expect(view.queryByRole('button', { name: 'أعد المحاولة' })).toBeNull();
  });

  it('second question after done has both bubbles and both answers', async () => {
    mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
    mockFetch
      .mockResolvedValueOnce({ kind: 'run', run: run({ status: 'done', answer: { question: 'السؤال الأول', summary: null, summary_dropped: false, summary_pending: false, pending_sections: [], focus_pending: false, sections: [section('hanafi')], narrowed_to: null, mode: 'detailed', filtered: false, offers: [], elapsed_seconds: 5, api_requests: 2 } }) })
      .mockResolvedValue({ kind: 'run', run: run({ status: 'running' }) });

    const view = await renderUi(<FiqhAskScreen />);

    // First question
    let input = view.getByPlaceholderText('اكتب سؤالك');
    await fireEvent.changeText(input, 'السؤال الأول');
    await fireEvent.press(view.getByRole('button', { name: 'أرسل' }));

    await act(async () => {
      await jest.advanceTimersByTimeAsync(4000);
    });

    expect(view.getByLabelText('السؤال الأول')).toBeOnTheScreen();
    expect(view.getByPlaceholderText('اكتب سؤال متابعة')).toBeOnTheScreen();

    // Second question
    input = view.getByPlaceholderText('اكتب سؤال متابعة');
    await fireEvent.changeText(input, QUESTION);
    await fireEvent.press(view.getByRole('button', { name: 'أرسل' }));

    await waitFor(() => {
      const bubbles = view.getAllByTestId(/question-bubble/);
      expect(bubbles.length >= 2).toBe(true);
    });
  });

  it('new chat button shows and opens confirmation', async () => {
    mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
    mockFetch.mockResolvedValue({ kind: 'run', run: run({ status: 'done', answer: { question: QUESTION, summary: null, summary_dropped: false, summary_pending: false, pending_sections: [], focus_pending: false, sections: [], narrowed_to: null, mode: 'detailed', filtered: false, offers: [], elapsed_seconds: 1, api_requests: 0 } }) });

    const view = await renderUi(<FiqhAskScreen />);

    const input = view.getByPlaceholderText('اكتب سؤالك');
    await fireEvent.changeText(input, QUESTION);
    await fireEvent.press(view.getByRole('button', { name: 'أرسل' }));

    await act(async () => {
      await jest.advanceTimersByTimeAsync(4000);
    });

    expect(view.getByRole('button', { name: 'محادثة جديدة' })).toBeOnTheScreen();

    await fireEvent.press(view.getByRole('button', { name: 'محادثة جديدة' }));

    await waitFor(() => expect(view.getByText(/محادثة جديدة؟/)).toBeOnTheScreen());

    // Cancel keeps turns
    await fireEvent.press(view.getByRole('button', { name: 'إلغاء' }));

    await waitFor(() => expect(view.queryByText(/محادثة جديدة؟/)).toBeNull());
    expect(view.getByLabelText(QUESTION)).toBeOnTheScreen();
  });

  it('new chat confirm clears back to empty chat', async () => {
    mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
    mockFetch.mockResolvedValue({ kind: 'run', run: run({ status: 'done', answer: { question: QUESTION, summary: null, summary_dropped: false, summary_pending: false, pending_sections: [], focus_pending: false, sections: [], narrowed_to: null, mode: 'detailed', filtered: false, offers: [], elapsed_seconds: 1, api_requests: 0 } }) });

    const view = await renderUi(<FiqhAskScreen />);

    const input = view.getByPlaceholderText('اكتب سؤالك');
    await fireEvent.changeText(input, QUESTION);
    await fireEvent.press(view.getByRole('button', { name: 'أرسل' }));

    await act(async () => {
      await jest.advanceTimersByTimeAsync(4000);
    });

    await fireEvent.press(view.getByRole('button', { name: 'محادثة جديدة' }));

    await waitFor(() => expect(view.getByText(/محادثة جديدة؟/)).toBeOnTheScreen());

    await fireEvent.press(view.getByRole('button', { name: 'حذف وبدء محادثة جديدة' }));

    await waitFor(() => expect(view.queryByLabelText(QUESTION)).toBeNull());
    expect(view.getByPlaceholderText('اكتب سؤالك')).toBeOnTheScreen();
    expect(view.queryByRole('button', { name: 'محادثة جديدة' })).toBeNull();
  });

  it('citation opens sheet', async () => {
    mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
    mockFetch.mockResolvedValue({
      kind: 'run',
      run: run({
        status: 'done',
        answer: {
          question: QUESTION,
          summary: null,
          summary_dropped: false,
          summary_pending: false,
          pending_sections: [],
          focus_pending: false,
          sections: [section('hanafi')],
          narrowed_to: null,
          mode: 'detailed',
          filtered: false,
          offers: [],
          elapsed_seconds: 1,
          api_requests: 1,
        },
      }),
    });

    const view = await renderUi(<FiqhAskScreen />);

    const input = view.getByPlaceholderText('اكتب سؤالك');
    await fireEvent.changeText(input, QUESTION);
    await fireEvent.press(view.getByRole('button', { name: 'أرسل' }));

    await act(async () => {
      await jest.advanceTimersByTimeAsync(4000);
    });

    await fireEvent.press(view.getByRole('button', { name: /فتح المقطع/ }));

    await waitFor(() => expect(view.getByText('المقطع المستشهد به')).toBeOnTheScreen());
  });

  describe('English', () => {
    it('shows English labels', async () => {
      mockStart.mockResolvedValue({ kind: 'started', id: 'run-1' });
      mockFetch.mockResolvedValue({ kind: 'run', run: run({ status: 'running' }) });

      const view = await renderUi(<FiqhAskScreen />, { locale: 'en' });

      expect(view.getByPlaceholderText('Write your question')).toBeOnTheScreen();
      expect(view.getByRole('button', { name: 'Send' })).toBeOnTheScreen();
    });
  });

  describe('answer mode and sources (ADR 0114)', () => {
    it('shows the mode and the sources under the title, as «مفصّل» and «كل المصادر» by default', async () => {
      const view = await renderUi(<FiqhAskScreen />);

      expect(view.getByRole('button', { name: 'طريقة الإجابة: مفصّل' })).toBeOnTheScreen();
      expect(view.getByRole('button', { name: 'المصادر: كل المصادر' })).toBeOnTheScreen();
    });

    it('fetches the source list when the sources sheet is first opened, and only once', async () => {
      mockFetchSources.mockResolvedValue({ branches: [{ branch: 'hanafi', books: ['كتاب تجريبي ١'], authors: [] }] });
      const view = await renderUi(<FiqhAskScreen />);

      fireEvent.press(view.getByRole('button', { name: 'المصادر: كل المصادر' }));
      await waitFor(() => expect(mockFetchSources).toHaveBeenCalledTimes(1));
      expect(view.getByLabelText('المصادر')).toBeOnTheScreen();
    });

    it('opens the mode menu from the chip', async () => {
      const view = await renderUi(<FiqhAskScreen />);

      fireEvent.press(view.getByRole('button', { name: 'طريقة الإجابة: مفصّل' }));

      await waitFor(() => expect(view.getByLabelText('طريقة الإجابة')).toBeOnTheScreen());
    });
  });
});
