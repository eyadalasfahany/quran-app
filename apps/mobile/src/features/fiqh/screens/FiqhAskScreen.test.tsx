// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { fireEvent } from '@testing-library/react-native';

import { isFiqhPreviewEnabled } from '@/core/dev/fiqh-preview';
import { renderUi } from '../../../../jest/render-ui';
import type { FiqhRun } from '../api/fiqh-api';
import type { FiqhState } from '../hooks/useFiqhQuestion';

import { FiqhAskScreen } from './FiqhAskScreen';

// The screen only composes: its states are driven here. The hook's own flow (polling, errors, timeout) is tested in
// hooks/useFiqhQuestion.test.ts.
const mockHook = {
  text: '',
  setText: jest.fn(),
  canAsk: false,
  busy: false,
  state: { phase: 'idle', question: '', run: null, error: null, summaryOutcome: null } as FiqhState,
  ask: jest.fn(),
  reset: jest.fn(),
};

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return { ...actual, useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 59 }) };
});
jest.mock('@/core/dev/fiqh-preview', () => ({ isFiqhPreviewEnabled: jest.fn(() => true) }));
jest.mock('../hooks/useFiqhQuestion', () => ({
  ...jest.requireActual<typeof import('../hooks/useFiqhQuestion')>('../hooks/useFiqhQuestion'),
  useFiqhQuestion: () => mockHook,
}));

// Placeholder text only: never a real question or ruling (ADR 0106).
const QUESTION = 'نص تجريبي — ليس سؤالًا';
const PASSAGE = 'نص تجريبي ١ — ليس حكمًا';


function answerRun(overrides: Partial<NonNullable<FiqhRun['answer']>> = {}): FiqhRun {
  const none = (branch: 'maliki' | 'shafii' | 'hanbali' | 'fatwas') => ({
    branch,
    status: 'none' as const,
    quotes: [],
    nearest: [],
    error: null,
    counts: { dropped: 0, rejected: 0 },
  });
  return {
    id: 'run-1',
    status: 'done',
    progress: [{ stage: 'summarize', branch: null, at_ms: 5 }],
    error_code: null,
    answer: {
      question: QUESTION,
      summary: { sentences: [{ text: 'جملة تجريبية ليست حكمًا', cites: [1] }] },
      summary_dropped: false,
      summary_pending: false,
      sections: [
        {
          branch: 'hanafi',
          status: 'answered',
          quotes: [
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
              url: '',
            },
          ],
          nearest: [],
          error: null,
          counts: { dropped: 0, rejected: 0 },
        },
        none('maliki'),
        none('shafii'),
        none('hanbali'),
        none('fatwas'),
      ],
      elapsed_seconds: 42,
      api_requests: 7,
      ...overrides,
    },
  };
}

function setState(state: FiqhState, extra: Partial<typeof mockHook> = {}) {
  Object.assign(mockHook, { text: state.question, canAsk: state.question.length > 0, busy: false, ...extra });
  mockHook.state = state;
}

describe('FiqhAskScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (isFiqhPreviewEnabled as jest.Mock).mockReturnValue(true);
    setState({ phase: 'idle', question: '', run: null, error: null, summaryOutcome: null }, { text: '', canAsk: false });
  });

  it('renders nothing outside the development preview', async () => {
    (isFiqhPreviewEnabled as jest.Mock).mockReturnValue(false);
    const view = await renderUi(<FiqhAskScreen />);

    expect(view.queryByTestId('fiqh-screen')).toBeNull();
  });

  it('starts with the intro, the field and an ask button that waits for a question', async () => {
    const view = await renderUi(<FiqhAskScreen />);

    expect(view.getByTestId('fiqh-screen')).toBeOnTheScreen();
    expect(view.getByText('نبحث في كتب الفقه المعتمدة والفتاوى، ونعرض النصوص كما وردت مع ذكر مصدرها.')).toBeOnTheScreen();
    expect(view.getByText('٠ / ٥٠٠')).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'اسأل' })).toBeDisabled();
  });

  it('has no back button: it is a tab root', async () => {
    const view = await renderUi(<FiqhAskScreen />);

    expect(view.queryByRole('button', { name: 'رجوع' })).toBeNull();
  });

  it('asks with the typed question once it is long enough', async () => {
    setState({ phase: 'idle', question: '', run: null, error: null, summaryOutcome: null }, { text: QUESTION, canAsk: true });
    const view = await renderUi(<FiqhAskScreen />);

    fireEvent.press(view.getByRole('button', { name: 'اسأل' }));

    expect(mockHook.ask).toHaveBeenCalledTimes(1);
  });

  it('shows a spinner while the run is queued, and the busy button', async () => {
    setState(
      { phase: 'polling', question: QUESTION, run: null, error: null, summaryOutcome: null },
      { busy: true },
    );
    const view = await renderUi(<FiqhAskScreen />);

    expect(view.getByText(QUESTION)).toBeOnTheScreen();
    expect(view.getByTestId('fiqh-progress')).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'جارٍ البحث…' })).toBeDisabled();
  });

  it('shows the stages of a running run', async () => {
    setState(
      {
        phase: 'polling',
        question: QUESTION,
        run: { id: 'run-1', status: 'running', progress: [{ stage: 'retrieve', branch: 'hanafi', at_ms: 1 }], answer: null, error_code: null },
        error: null,
        summaryOutcome: null,
      },
      { busy: true },
    );
    const view = await renderUi(<FiqhAskScreen />);

    expect(view.getByText('نبحث في كتب الحنفية…')).toBeOnTheScreen();
  });

  it('shows busy when the service queue is full, with the question kept and a retry', async () => {
    setState({ phase: 'error', question: QUESTION, run: null, error: 'busy', summaryOutcome: null });
    const view = await renderUi(<FiqhAskScreen />);

    expect(view.getByText('الخدمة مشغولة بأسئلة أخرى. حاول بعد دقيقة.')).toBeOnTheScreen();
    expect(view.getByText(QUESTION)).toBeOnTheScreen();
    fireEvent.press(view.getByRole('button', { name: 'أعد المحاولة' }));
    expect(mockHook.ask).toHaveBeenCalledTimes(1);
  });

  it('shows the summary, every section and the notice when done', async () => {
    setState({ phase: 'done', question: QUESTION, run: answerRun(), error: null, summaryOutcome: 'shown' });
    const view = await renderUi(<FiqhAskScreen />);

    expect(view.getByText('ملخص آلي لما وجدناه')).toBeOnTheScreen();
    expect(view.getByText(PASSAGE)).toBeOnTheScreen();
    expect(view.getByText('كتاب تجريبي ٣/١٢٤')).toBeOnTheScreen();
    expect(view.getAllByText('لم نجد نصًا في هذا الفرع')).toHaveLength(4);
    expect(view.getByTestId('fiqh-notice')).toBeOnTheScreen();
    expect(view.getByText('٤٢ ث · طلبات الواجهة: ٧', { exact: false })).toBeOnTheScreen();
  });

  it('shows a dev note, not the summary, when the summary was dropped', async () => {
    setState({
      phase: 'done',
      question: QUESTION,
      run: answerRun({ summary: null, summary_dropped: true }),
      error: null,
      summaryOutcome: 'dropped',
    });
    const view = await renderUi(<FiqhAskScreen />);

    expect(view.queryByText('ملخص آلي لما وجدناه')).toBeNull();
    expect(view.getByText('الملخص الآلي لم يجتز الفحص فلم يُعرض.')).toBeOnTheScreen();
  });

  it('a new question resets the screen', async () => {
    setState({ phase: 'done', question: QUESTION, run: answerRun(), error: null, summaryOutcome: 'shown' });
    const view = await renderUi(<FiqhAskScreen />);

    fireEvent.press(view.getByRole('button', { name: 'سؤال جديد' }));

    expect(mockHook.reset).toHaveBeenCalledTimes(1);
  });
});
