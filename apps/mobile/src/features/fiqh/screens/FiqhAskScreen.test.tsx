// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { isFiqhPreviewEnabled } from '@/core/dev/fiqh-preview';
import { REVEAL_STEP_MS } from '@/core/theme/motion';
import { renderUi } from '../../../../jest/render-ui';
import type { FiqhRun, FiqhSection } from '../api/fiqh-api';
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
jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual<typeof import('react-native-reanimated')>('react-native-reanimated');
  return { __esModule: true, ...actual, default: actual.default, useReducedMotion: jest.fn(() => true) };
});
jest.mock('@/core/dev/fiqh-preview', () => ({ isFiqhPreviewEnabled: jest.fn(() => true) }));
jest.mock('../hooks/useFiqhQuestion', () => ({
  ...jest.requireActual<typeof import('../hooks/useFiqhQuestion')>('../hooks/useFiqhQuestion'),
  useFiqhQuestion: () => mockHook,
}));

// Placeholder text only: never a real question, passage or ruling (ADR 0106).
const QUESTION = 'نص تجريبي — ليس سؤالًا';
const PASSAGE = 'نص تجريبي ١ — ليس حكمًا';
const PASSAGE_TWO = 'نص تجريبي ٢ — ليس حكمًا';
const SUMMARY_SENTENCE = 'جملة تجريبية ليست حكمًا';
const SUMMARY_LABEL = 'ملخص آلي';
const DROPPED = 'لم يجتز الملخص الآلي التحقق، فلم نعرضه. النصوص أدناه كما وردت في مصادرها.';
const UNKNOWN = 'لم يصل الملخص: انقطع الاتصال أو انتهت المهلة.';
const NONE_LINE = 'لم نجد نصًا في هذا الفرع';

function noneSection(branch: 'maliki' | 'shafii' | 'hanbali' | 'fatwas'): FiqhSection {
  return { branch, status: 'none', quotes: [], nearest: [], error: null, counts: { dropped: 0, rejected: 0 } };
}

function quoteOf(number: number, text: string) {
  return {
    number,
    quote: text,
    passage_id: `p${number}`,
    citation: `كتاب تجريبي ${number === 1 ? '٣/١٢٤' : '٧/٤٠'}`,
    book: 'كتاب تجريبي',
    author: 'مؤلف تجريبي',
    volume: number === 1 ? 3 : null,
    page_start: number === 1 ? 124 : 40,
    page_end: number === 1 ? 124 : null,
    url: '',
  };
}

function hanafiSection(): FiqhSection {
  return {
    branch: 'hanafi',
    status: 'answered',
    quotes: [quoteOf(1, PASSAGE)],
    nearest: [],
    error: null,
    counts: { dropped: 0, rejected: 0 },
  };
}

function answerRun(overrides: Partial<NonNullable<FiqhRun['answer']>> = {}): FiqhRun {
  return {
    id: 'run-1',
    status: 'done',
    progress: [{ stage: 'summarize', branch: null, at_ms: 5 }],
    error_code: null,
    answer: {
      question: QUESTION,
      summary: { sentences: [{ text: SUMMARY_SENTENCE, cites: [1] }] },
      summary_dropped: false,
      summary_pending: false,
      sections: [
        hanafiSection(),
        noneSection('maliki'),
        noneSection('shafii'),
        noneSection('hanbali'),
        noneSection('fatwas'),
      ],
      elapsed_seconds: 42,
      api_requests: 7,
      ...overrides,
    },
  };
}

/** A run still being written: its quotes are in, its summary is not (the partial status, docs/plans). */
function partialRun(overrides: Partial<NonNullable<FiqhRun['answer']>> = {}, stage: FiqhRun['progress'][number]['stage'] = 'judge'): FiqhRun {
  const run = answerRun({ summary: null, summary_pending: true, ...overrides });
  return { ...run, status: 'partial', progress: [{ stage: 'summarize', branch: null, at_ms: 4 }, { stage, branch: null, at_ms: 9 }] };
}

/** Two answered branches, so the reveal and the citation search run across them. */
function twoBranchRun(overrides: Partial<NonNullable<FiqhRun['answer']>> = {}): FiqhRun {
  const run = answerRun({
    summary: { sentences: [{ text: SUMMARY_SENTENCE, cites: [2] }] },
    sections: [
      hanafiSection(),
      {
        branch: 'maliki',
        status: 'answered',
        quotes: [quoteOf(2, PASSAGE_TWO)],
        nearest: [],
        error: null,
        counts: { dropped: 0, rejected: 0 },
      },
      noneSection('shafii'),
      noneSection('hanbali'),
      noneSection('fatwas'),
    ],
    ...overrides,
  });
  return run;
}

function setState(state: FiqhState, extra: Partial<typeof mockHook> = {}) {
  Object.assign(mockHook, { text: state.question, canAsk: state.question.length > 0, busy: false, ...extra });
  mockHook.state = state;
}

/** The test IDs of the rendered tree, in document order: used to check what sits above what. */
function testIdsInOrder(view: { toJSON: () => unknown }): string[] {
  const ids: string[] = [];
  const walk = (node: unknown): void => {
    if (typeof node !== 'object' || node === null) {
      return;
    }
    const element = node as { props?: { testID?: unknown }; children?: unknown[] };
    if (typeof element.props?.testID === 'string') {
      ids.push(element.props.testID);
    }
    (element.children ?? []).forEach(walk);
  };
  walk(view.toJSON());
  return ids;
}

/** Steps every word reveal to its end, one async act per step, as the device's timers would. */
async function revealEverything() {
  for (let index = 0; index < 400; index += 1) {
    await act(async () => {
      jest.advanceTimersByTime(REVEAL_STEP_MS);
    });
  }
}

describe('FiqhAskScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(useReducedMotion).mockReturnValue(true);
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
    setState({ phase: 'polling', question: QUESTION, run: null, error: null, summaryOutcome: null }, { busy: true });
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

  describe('while the answer is being written (answering)', () => {
    it('shows the question bubble, the searched row, the pending summary, the sections and the notice', async () => {
      setState({ phase: 'answering', question: QUESTION, run: partialRun(), error: null, summaryOutcome: 'pending' });
      const view = await renderUi(<FiqhAskScreen />);

      expect(view.getByLabelText(QUESTION)).toBeOnTheScreen();
      expect(view.getByText('بحثنا في ٥ أقسام من الكتب')).toBeOnTheScreen();
      expect(view.getByRole('progressbar', { name: 'نراجع كل جملة من الملخص مع نصوصها…' })).toBeOnTheScreen();
      expect(view.getByText('الحنفية')).toBeOnTheScreen();
      expect(view.getByText(`«${PASSAGE}»`)).toBeOnTheScreen();
      expect(view.getByTestId('fiqh-notice')).toBeOnTheScreen();
    });

    it('never shows summary text while the summary is pending, and has no new-question button or dev note', async () => {
      setState({ phase: 'answering', question: QUESTION, run: partialRun(), error: null, summaryOutcome: 'pending' });
      const view = await renderUi(<FiqhAskScreen />);

      expect(view.queryByText(SUMMARY_SENTENCE, { exact: false })).toBeNull();
      expect(view.queryByText(SUMMARY_LABEL)).toBeNull();
      expect(view.queryByRole('button', { name: 'سؤال جديد' })).toBeNull();
      expect(view.queryByTestId('fiqh-dev-note')).toBeNull();
    });

    it('shows the summarising stage when the last stage is not the judge', async () => {
      setState({
        phase: 'answering',
        question: QUESTION,
        run: partialRun({}, 'summarize'),
        error: null,
        summaryOutcome: 'pending',
      });
      const view = await renderUi(<FiqhAskScreen />);

      expect(view.getByRole('progressbar', { name: 'نكتب ملخصًا لما وجدناه…' })).toBeOnTheScreen();
    });
  });

  describe('when done', () => {
    it('shows the summary above the first branch, with its label', async () => {
      setState({ phase: 'done', question: QUESTION, run: answerRun(), error: null, summaryOutcome: 'shown' });
      const view = await renderUi(<FiqhAskScreen />);

      expect(view.getByText(SUMMARY_LABEL)).toBeOnTheScreen();
      expect(view.getByText(SUMMARY_SENTENCE, { exact: false })).toBeOnTheScreen();
      const ids = testIdsInOrder(view);
      expect(ids.indexOf('fiqh-summary')).toBeGreaterThan(-1);
      expect(ids.indexOf('fiqh-summary')).toBeLessThan(ids.indexOf('fiqh-section-hanafi'));
    });

    it('shows every branch, the notice and the dev run line, and the new-question button', async () => {
      setState({ phase: 'done', question: QUESTION, run: answerRun(), error: null, summaryOutcome: 'shown' });
      const view = await renderUi(<FiqhAskScreen />);

      expect(view.getByText(`«${PASSAGE}»`)).toBeOnTheScreen();
      expect(view.getByRole('button', { name: 'فتح المقطع: كتاب تجريبي ٣/١٢٤' })).toBeOnTheScreen();
      expect(view.getAllByText(NONE_LINE)).toHaveLength(4);
      expect(view.getByTestId('fiqh-notice')).toBeOnTheScreen();
      expect(view.getByText('٤٢ ث · طلبات الواجهة: ٧', { exact: false })).toBeOnTheScreen();
      expect(view.getByRole('button', { name: 'سؤال جديد' })).toBeOnTheScreen();
    });

    it('shows the dropped note, not the summary, when the summary did not pass', async () => {
      setState({
        phase: 'done',
        question: QUESTION,
        run: answerRun({ summary: null, summary_dropped: true }),
        error: null,
        summaryOutcome: 'dropped',
      });
      const view = await renderUi(<FiqhAskScreen />);

      expect(view.queryByText(SUMMARY_LABEL)).toBeNull();
      expect(view.getByText(DROPPED)).toBeOnTheScreen();
    });

    it('shows neither the summary nor the dropped note when the summary was never made', async () => {
      setState({
        phase: 'done',
        question: QUESTION,
        run: answerRun({ summary: null, summary_dropped: false }),
        error: null,
        summaryOutcome: 'none',
      });
      const view = await renderUi(<FiqhAskScreen />);

      expect(view.queryByText(SUMMARY_LABEL)).toBeNull();
      expect(view.queryByText(DROPPED)).toBeNull();
      expect(view.getByText(`«${PASSAGE}»`)).toBeOnTheScreen();
    });

    it('shows the dev line when the summary did not arrive, and keeps the quotes', async () => {
      setState({
        phase: 'done',
        question: QUESTION,
        run: answerRun({ summary: null, summary_dropped: false }),
        error: null,
        summaryOutcome: 'unknown',
      });
      const view = await renderUi(<FiqhAskScreen />);

      expect(view.getByText(UNKNOWN)).toBeOnTheScreen();
      expect(view.getByText(`«${PASSAGE}»`)).toBeOnTheScreen();
      expect(view.queryByText(SUMMARY_LABEL)).toBeNull();
    });

    it('a new question resets the screen', async () => {
      setState({ phase: 'done', question: QUESTION, run: answerRun(), error: null, summaryOutcome: 'shown' });
      const view = await renderUi(<FiqhAskScreen />);

      fireEvent.press(view.getByRole('button', { name: 'سؤال جديد' }));

      expect(mockHook.reset).toHaveBeenCalledTimes(1);
    });
  });

  describe('citations', () => {
    it('opens the passage behind a chip, and closes it with the close button', async () => {
      setState({ phase: 'done', question: QUESTION, run: answerRun(), error: null, summaryOutcome: 'shown' });
      const view = await renderUi(<FiqhAskScreen />);

      expect(view.queryByText('المقطع المستشهد به')).toBeNull();
      fireEvent.press(view.getByRole('button', { name: 'فتح المقطع: كتاب تجريبي ٣/١٢٤' }));

      await waitFor(() => expect(view.getByText('المقطع المستشهد به')).toBeOnTheScreen());
      expect(view.getByText('الجزء ٣ · ص ١٢٤')).toBeOnTheScreen();
      expect(view.getAllByText(`«${PASSAGE}»`)).toHaveLength(2);

      fireEvent.press(view.getByRole('button', { name: 'إغلاق' }));

      await waitFor(() => expect(view.queryByText('المقطع المستشهد به')).toBeNull());
    });

    it('opens the passage of a summary cite, found in any branch', async () => {
      setState({ phase: 'done', question: QUESTION, run: twoBranchRun(), error: null, summaryOutcome: 'shown' });
      const view = await renderUi(<FiqhAskScreen />);

      fireEvent.press(view.getByRole('button', { name: 'فتح النص ٢' }));

      await waitFor(() => expect(view.getByText('المقطع المستشهد به')).toBeOnTheScreen());
      expect(view.getByText('ص ٤٠')).toBeOnTheScreen();
      expect(view.getAllByText(`«${PASSAGE_TWO}»`)).not.toHaveLength(0);
    });
  });

  describe('motion', () => {
    it('Reduce Motion: every branch and every quote shows its full text at once', async () => {
      setState({ phase: 'done', question: QUESTION, run: twoBranchRun(), error: null, summaryOutcome: 'shown' });
      const view = await renderUi(<FiqhAskScreen />);

      expect(view.getByText(`«${PASSAGE}»`)).toBeOnTheScreen();
      expect(view.getByText(`«${PASSAGE_TWO}»`)).toBeOnTheScreen();
      expect(view.getByText('المالكية')).toBeOnTheScreen();
    });

    describe('with Reduce Motion off', () => {
      beforeEach(() => {
        jest.useFakeTimers();
        jest.mocked(useReducedMotion).mockReturnValue(false);
      });

      afterEach(() => {
        jest.useRealTimers();
      });

      it('reveals the branches one after another, each only once', async () => {
        setState({ phase: 'done', question: QUESTION, run: twoBranchRun(), error: null, summaryOutcome: 'shown' });
        const view = await renderUi(<FiqhAskScreen />);

        expect(view.getByText('الحنفية')).toBeOnTheScreen();
        expect(view.queryByText('المالكية')).toBeNull();

        await revealEverything();

        expect(view.getByText('المالكية')).toBeOnTheScreen();
        expect(view.getByText(`«${PASSAGE_TWO}»`)).toBeOnTheScreen();
        expect(view.getByText(SUMMARY_LABEL)).toBeOnTheScreen();
      });
    });
  });

  describe('in English', () => {
    it('shows the English labels for the question, the searched row and the summary', async () => {
      setState({ phase: 'done', question: QUESTION, run: answerRun(), error: null, summaryOutcome: 'shown' });
      const view = await renderUi(<FiqhAskScreen />, { locale: 'en' });

      expect(view.getByText('Automatic summary')).toBeOnTheScreen();
      expect(view.getByText('Searched 5 sections of the books')).toBeOnTheScreen();
      expect(view.getByRole('button', { name: 'New question' })).toBeOnTheScreen();
    });
  });
});
