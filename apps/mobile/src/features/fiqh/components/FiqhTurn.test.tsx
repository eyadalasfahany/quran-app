import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { renderUi } from '../../../../jest/render-ui';
import { ThemeProvider } from '@/core/theme';
import { REVEAL_STEP_MS } from '@/core/theme/motion';
import type { FiqhQuote, FiqhSection } from '../api/fiqh-api';
import type { FiqhTurn as FiqhTurnType } from '../hooks/useFiqhChat';

import { FiqhTurn } from './FiqhTurn';

jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual<typeof import('react-native-reanimated')>('react-native-reanimated');
  return { __esModule: true, ...actual, default: actual.default, useReducedMotion: jest.fn(() => true) };
});

// Placeholder text only: never a real question or ruling (ADR 0106).
const QUESTION = 'نص تجريبي — ليس سؤالًا';
const PASSAGE = 'نص تجريبي ١ — ليس حكمًا';
const SUMMARY_SENTENCE = 'جملة تجريبية ليست حكمًا';

function quote(number: number, text: string): FiqhQuote {
  return {
    number,
    quote: text,
    passage_id: `p${number}`,
    citation: `كتاب تجريبي ٣/${number}٠`,
    book: 'كتاب تجريبي',
    author: 'مؤلف تجريبي',
    volume: 3,
    page_start: number * 10,
    page_end: number * 10,
    url: 'https://example.invalid/placeholder',
    focus: null,
    links: [],
  };
}

function section(branch: 'hanafi' | 'maliki' | 'shafii' | 'hanbali' | 'fatwas' = 'hanafi'): FiqhSection {
  return {
    branch,
    status: 'answered',
    quotes: branch === 'hanafi' ? [quote(1, PASSAGE)] : [],
    nearest: [],
    nearest_passages: [],
    error: null,
    counts: { dropped: 0, rejected: 0 },
  };
}

function baseTurn(overrides: Partial<FiqhTurnType> = {}): FiqhTurnType {
  return {
    id: 'turn-1',
    question: QUESTION,
    phase: 'done' as const,
    run: {
      id: 'run-1',
      status: 'done' as const,
      progress: [],
      answer: null,
      error_code: null, out_of_scope: null,
    },
    error: null,
    summaryOutcome: null,
    ...overrides,
  };
}

// True when the rendered tree holds a node of this host or component type (a spinner would be one).
function hasNodeOfType(view: { toJSON: () => unknown }, type: string): boolean {
  const walk = (node: unknown): boolean => {
    if (node === null || typeof node !== 'object') {
      return false;
    }
    if (Array.isArray(node)) {
      return node.some(walk);
    }
    const json = node as { type?: unknown; children?: unknown[] };
    return json.type === type || (json.children?.some(walk) ?? false);
  };
  return walk(view.toJSON());
}

describe('FiqhTurn', () => {
  const onRetry = jest.fn();
  const onCitationOpen = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(useReducedMotion).mockReturnValue(true);
  });

  describe('asking phase with run null', () => {
    it('shows the question bubble and spinner, no events', async () => {
      const turn = baseTurn({
        phase: 'asking',
        run: null,
      });

      const view = await renderUi(
        <FiqhTurn onCitationOpen={onCitationOpen} onRetry={onRetry} turn={turn} />,
      );

      expect(view.getByLabelText(QUESTION)).toBeOnTheScreen();
      expect(view.getByTestId('fiqh-progress')).toBeOnTheScreen();
    });
  });

  describe('out-of-scope reply (ADR 0109)', () => {
    it('shows the reply card, no sections and no error, for a done run with out_of_scope', async () => {
      const turn = baseTurn({
        phase: 'done',
        run: { id: 'run-1', status: 'done', progress: [], answer: null, error_code: null, out_of_scope: { reply: 'رد تجريبي' } },
      });

      const view = await renderUi(<FiqhTurn onCitationOpen={onCitationOpen} onRetry={onRetry} turn={turn} />);

      expect(view.getByLabelText(QUESTION)).toBeOnTheScreen();
      expect(view.getByText('رد تجريبي')).toBeOnTheScreen();
      expect(view.getByText('رد آلي')).toBeOnTheScreen();
    });
  });

  describe('polling phase', () => {
    it('shows the question bubble and progress events', async () => {
      const turn = baseTurn({
        phase: 'polling',
        run: {
          id: 'run-1',
          status: 'running',
          progress: [{ stage: 'retrieve', branch: 'hanafi', at_ms: 10 }],
          answer: null,
          error_code: null, out_of_scope: null,
        },
      });

      const view = await renderUi(
        <FiqhTurn onCitationOpen={onCitationOpen} onRetry={onRetry} turn={turn} />,
      );

      expect(view.getByLabelText(QUESTION)).toBeOnTheScreen();
      expect(view.getByTestId('fiqh-progress')).toBeOnTheScreen();
    });
  });

  describe('error phase', () => {
    it('shows FiqhErrorState and retry button', async () => {
      const turn = baseTurn({
        phase: 'error',
        error: 'offline',
      });

      const view = await renderUi(
        <FiqhTurn onCitationOpen={onCitationOpen} onRetry={onRetry} turn={turn} />,
      );

      expect(view.getByText(/أنت غير متصل/)).toBeOnTheScreen();
      fireEvent.press(view.getByRole('button', { name: 'أعد المحاولة' }));
      expect(onRetry).toHaveBeenCalled();
    });
  });

  describe('done phase with answer', () => {
    it('renders searched row and sections', async () => {
      const turn = baseTurn({
        phase: 'done',
        summaryOutcome: 'shown',
        run: {
          id: 'run-1',
          status: 'done',
          progress: [],
          answer: {
            question: QUESTION,
            summary: { sentences: [{ text: SUMMARY_SENTENCE, cites: [1] }] },
            summary_dropped: false,
            summary_pending: false,
            pending_sections: [],
            focus_pending: false,
            sections: [section('hanafi'), section('maliki'), section('shafii'), section('hanbali'), section('fatwas')],
            narrowed_to: null,
            mode: 'detailed' as const,
            filtered: false,
            offers: [],
            elapsed_seconds: 10,
            api_requests: 5,
          },
          error_code: null, out_of_scope: null,
        },
      });

      const view = await renderUi(
        <FiqhTurn onCitationOpen={onCitationOpen} onRetry={onRetry} turn={turn} />,
      );

      expect(view.getByText(/بحثنا في/)).toBeOnTheScreen();
      expect(view.getByText('ملخص آلي')).toBeOnTheScreen();
      expect(view.getByText(`«${PASSAGE}»`)).toBeOnTheScreen();
      expect(view.getByText('الحنفية')).toBeOnTheScreen();
    });

    it('citation press calls onCitationOpen', async () => {
      const turn = baseTurn({
        phase: 'done',
        summaryOutcome: 'shown',
        run: {
          id: 'run-1',
          status: 'done',
          progress: [],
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
            elapsed_seconds: 10,
            api_requests: 5,
          },
          error_code: null, out_of_scope: null,
        },
      });

      const view = await renderUi(
        <FiqhTurn onCitationOpen={onCitationOpen} onRetry={onRetry} turn={turn} />,
      );

      fireEvent.press(view.getByRole('button', { name: /فتح المقطع/ }));
      expect(onCitationOpen).toHaveBeenCalledWith(expect.objectContaining({ quote: PASSAGE }), undefined);
    });
  });

  describe('reveal prop', () => {
    it('reveal false shows all sections at once', async () => {
      const turn = baseTurn({
        phase: 'done',
        summaryOutcome: 'shown',
        run: {
          id: 'run-1',
          status: 'done',
          progress: [],
          answer: {
            question: QUESTION,
            summary: null,
            summary_dropped: false,
            summary_pending: false,
            pending_sections: [],
            focus_pending: false,
            sections: [section('hanafi'), section('maliki')],
            narrowed_to: null,
            mode: 'detailed',
            filtered: false,
            offers: [],
            elapsed_seconds: 10,
            api_requests: 5,
          },
          error_code: null, out_of_scope: null,
        },
      });

      const view = await renderUi(
        <FiqhTurn onCitationOpen={onCitationOpen} onRetry={onRetry} reveal={false} turn={turn} />,
      );

      expect(view.getByText('الحنفية')).toBeOnTheScreen();
      expect(view.getByText('المالكية')).toBeOnTheScreen();
    });

    describe('reveal true with Reduce Motion off', () => {
      beforeEach(() => {
        jest.useFakeTimers();
        jest.mocked(useReducedMotion).mockReturnValue(false);
      });

      afterEach(() => {
        jest.useRealTimers();
      });

      it('shows only first section until revealed', async () => {
        const turn = baseTurn({
          phase: 'done',
          summaryOutcome: 'shown',
          run: {
            id: 'run-1',
            status: 'done',
            progress: [],
            answer: {
              question: QUESTION,
              summary: null,
              summary_dropped: false,
              summary_pending: false,
              pending_sections: [],
            focus_pending: false,
              sections: [section('hanafi'), section('maliki')],
              narrowed_to: null,
              mode: 'detailed',
              filtered: false,
              offers: [],
              elapsed_seconds: 10,
              api_requests: 5,
            },
            error_code: null, out_of_scope: null,
          },
        });

        const view = await renderUi(
          <FiqhTurn onCitationOpen={onCitationOpen} onRetry={onRetry} reveal={true} turn={turn} />,
        );

        expect(view.getByText('الحنفية')).toBeOnTheScreen();
        expect(view.queryByText('المالكية')).toBeNull();

        // Trigger reveal by advancing timers
        await act(async () => {
          jest.advanceTimersByTime(REVEAL_STEP_MS * 10);
        });

        await waitFor(() => expect(view.queryByText('المالكية')).toBeOnTheScreen());
      });
    });

    it('reveal true with Reduce Motion on shows all sections', async () => {
      jest.mocked(useReducedMotion).mockReturnValue(true);

      const turn = baseTurn({
        phase: 'done',
        summaryOutcome: 'shown',
        run: {
          id: 'run-1',
          status: 'done',
          progress: [],
          answer: {
            question: QUESTION,
            summary: null,
            summary_dropped: false,
            summary_pending: false,
            pending_sections: [],
            focus_pending: false,
            sections: [section('hanafi'), section('maliki')],
            narrowed_to: null,
            mode: 'detailed',
            filtered: false,
            offers: [],
            elapsed_seconds: 10,
            api_requests: 5,
          },
          error_code: null, out_of_scope: null,
        },
      });

      const view = await renderUi(
        <FiqhTurn onCitationOpen={onCitationOpen} onRetry={onRetry} reveal={true} turn={turn} />,
      );

      expect(view.getByText('الحنفية')).toBeOnTheScreen();
      expect(view.getByText('المالكية')).toBeOnTheScreen();
    });
  });

  describe('summary last (ADR 0110)', () => {
    // The testIDs of the rendered tree, in document order (the order the reader sees them).
    function testIdsInOrder(view: { toJSON: () => unknown }): string[] {
      const ids: string[] = [];
      const walk = (node: unknown) => {
        if (node === null || typeof node !== 'object') {
          return;
        }
        if (Array.isArray(node)) {
          node.forEach(walk);
          return;
        }
        const json = node as { props?: { testID?: string }; children?: unknown[] };
        if (typeof json.props?.testID === 'string') {
          ids.push(json.props.testID);
        }
        json.children?.forEach(walk);
      };
      walk(view.toJSON());
      return ids;
    }

    const answer = (summary: { sentences: { text: string; cites: number[] }[] } | null) => ({
      question: QUESTION,
      summary,
      summary_dropped: false,
      summary_pending: summary === null,
      pending_sections: [],
      focus_pending: false,
      sections: [section('hanafi'), section('maliki')],
      narrowed_to: null,
      mode: 'detailed' as const,
      filtered: false,
      offers: [],
      elapsed_seconds: 10,
      api_requests: 5,
    });

    it('shows the summary after every section, when done and shown', async () => {
      const turn = baseTurn({
        phase: 'done',
        summaryOutcome: 'shown',
        run: { id: 'run-1', status: 'done', progress: [], answer: answer({ sentences: [{ text: SUMMARY_SENTENCE, cites: [1] }] }), error_code: null, out_of_scope: null },
      });

      const view = await renderUi(<FiqhTurn onCitationOpen={onCitationOpen} onRetry={onRetry} turn={turn} />);
      const ids = testIdsInOrder(view);

      expect(ids.indexOf('fiqh-section-maliki')).toBeGreaterThan(-1);
      expect(ids.indexOf('fiqh-summary')).toBeGreaterThan(ids.indexOf('fiqh-section-hanafi'));
      expect(ids.indexOf('fiqh-summary')).toBeGreaterThan(ids.indexOf('fiqh-section-maliki'));
      expect(ids.indexOf('fiqh-summary')).toBeGreaterThan(-1);
    });

    it('shows the pending step after the sections while the summary is being written', async () => {
      const turn = baseTurn({
        phase: 'answering',
        summaryOutcome: null,
        run: { id: 'run-1', status: 'running', progress: [{ stage: 'summarize', branch: null, at_ms: 10 }], answer: answer(null), error_code: null, out_of_scope: null },
      });

      const view = await renderUi(<FiqhTurn onCitationOpen={onCitationOpen} onRetry={onRetry} turn={turn} />);
      const ids = testIdsInOrder(view);

      expect(ids.indexOf('fiqh-summary-status')).toBeGreaterThan(ids.indexOf('fiqh-section-maliki'));
      expect(ids.indexOf('fiqh-summary-status-step')).toBeGreaterThan(ids.indexOf('fiqh-section-maliki'));
      expect(view.getByLabelText('أكتب لك خلاصة ما وجدته…')).toBeOnTheScreen();
      expect(hasNodeOfType(view, 'ActivityIndicator')).toBe(false);
    });

    it('shows the dropped note after the sections', async () => {
      const turn = baseTurn({
        phase: 'done',
        summaryOutcome: 'dropped',
        run: { id: 'run-1', status: 'done', progress: [], answer: answer(null), error_code: null, out_of_scope: null },
      });

      const view = await renderUi(<FiqhTurn onCitationOpen={onCitationOpen} onRetry={onRetry} turn={turn} />);
      const ids = testIdsInOrder(view);

      expect(view.getByText('لم يجتز الملخص الآلي التحقق، فلم نعرضه. النصوص أعلاه كما وردت في مصادرها.')).toBeOnTheScreen();
      expect(ids.indexOf('fiqh-summary-status')).toBeGreaterThan(ids.indexOf('fiqh-section-maliki'));
    });

    it('a live turn keeps the summary back until every quote is written (developer, 8 Dec 2026)', async () => {
      jest.useFakeTimers();
      jest.mocked(useReducedMotion).mockReturnValue(false);
      try {
        // The summary arrived while the first section was still being written.
        const turn = baseTurn({
          phase: 'done',
          summaryOutcome: 'shown',
          run: { id: 'run-1', status: 'done', progress: [], answer: answer({ sentences: [{ text: SUMMARY_SENTENCE, cites: [1] }] }), error_code: null, out_of_scope: null },
        });

        const view = await renderUi(<FiqhTurn onCitationOpen={onCitationOpen} onRetry={onRetry} reveal turn={turn} />);

        expect(view.queryByTestId('fiqh-summary')).toBeNull();
        expect(view.getByLabelText('أكتب لك خلاصة ما وجدته…')).toBeOnTheScreen();

        // One timer step per act: each written word schedules the next.
        for (let step = 0; step < 200 && view.queryByTestId('fiqh-summary') === null; step += 1) {
          await act(async () => {
            jest.advanceTimersByTime(REVEAL_STEP_MS);
          });
        }

        expect(view.getByTestId('fiqh-summary')).toBeOnTheScreen();
        expect(view.getByText(`«${PASSAGE}»`)).toBeOnTheScreen();
        expect(view.queryByLabelText('أكتب لك خلاصة ما وجدته…')).toBeNull();
      } finally {
        jest.mocked(useReducedMotion).mockReturnValue(true);
        jest.useRealTimers();
      }
    });

    it('a live turn shows the dropped note only after every quote is written', async () => {
      jest.useFakeTimers();
      jest.mocked(useReducedMotion).mockReturnValue(false);
      try {
        const turn = baseTurn({
          phase: 'done',
          summaryOutcome: 'dropped',
          run: { id: 'run-1', status: 'done', progress: [], answer: answer(null), error_code: null, out_of_scope: null },
        });

        const view = await renderUi(<FiqhTurn onCitationOpen={onCitationOpen} onRetry={onRetry} reveal turn={turn} />);
        const dropped = 'لم يجتز الملخص الآلي التحقق، فلم نعرضه. النصوص أعلاه كما وردت في مصادرها.';

        expect(view.queryByText(dropped)).toBeNull();
        for (let step = 0; step < 200 && view.queryByText(dropped) === null; step += 1) {
          await act(async () => {
            jest.advanceTimersByTime(REVEAL_STEP_MS);
          });
        }
        expect(view.getByText(dropped)).toBeOnTheScreen();
      } finally {
        jest.mocked(useReducedMotion).mockReturnValue(true);
        jest.useRealTimers();
      }
    });

    it('shows the searched row above the sections', async () => {
      const turn = baseTurn({
        phase: 'done',
        summaryOutcome: null,
        run: { id: 'run-1', status: 'done', progress: [], answer: answer(null), error_code: null, out_of_scope: null },
      });

      const view = await renderUi(<FiqhTurn onCitationOpen={onCitationOpen} onRetry={onRetry} turn={turn} />);

      expect(view.getByText(/بحثنا في/)).toBeOnTheScreen();
      expect(testIdsInOrder(view)).toContain('fiqh-section-hanafi');
    });
  });

  describe('RTL and LTR', () => {
    it('renders in Arabic', async () => {
      const turn = baseTurn({
        phase: 'done',
        summaryOutcome: 'shown',
        run: {
          id: 'run-1',
          status: 'done',
          progress: [],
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
            elapsed_seconds: 10,
            api_requests: 5,
          },
          error_code: null, out_of_scope: null,
        },
      });

      const view = await renderUi(
        <FiqhTurn onCitationOpen={onCitationOpen} onRetry={onRetry} turn={turn} />,
        { locale: 'ar' },
      );

      expect(view.getByText(`«${PASSAGE}»`)).toBeOnTheScreen();
      expect(view.getByText('الحنفية')).toBeOnTheScreen();
    });

    it('renders in English', async () => {
      const turn = baseTurn({
        phase: 'done',
        summaryOutcome: 'shown',
        run: {
          id: 'run-1',
          status: 'done',
          progress: [],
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
            elapsed_seconds: 10,
            api_requests: 5,
          },
          error_code: null, out_of_scope: null,
        },
      });

      const view = await renderUi(
        <FiqhTurn onCitationOpen={onCitationOpen} onRetry={onRetry} turn={turn} />,
        { locale: 'en' },
      );

      expect(view.getByText(`«${PASSAGE}»`)).toBeOnTheScreen();
    });
  });
});

describe('FiqhTurn narrowed answer', () => {
  const onRetry = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(useReducedMotion).mockReturnValue(true);
  });

  // A done answer with one summary sentence, narrowed to the given sources (narrowed_to is not in the generated type yet).
  function narrowedTurn(narrowedTo: ('hanafi' | 'maliki' | 'shafii' | 'hanbali' | 'fatwas')[] | null, overrides: Partial<FiqhTurnType> = {}): FiqhTurnType {
    const answer = {
      question: QUESTION,
      summary: { sentences: [{ text: SUMMARY_SENTENCE, cites: [1] }] },
      summary_dropped: false,
      summary_pending: false,
      pending_sections: [],
      focus_pending: false,
      sections: [section('hanbali')],
      elapsed_seconds: 10,
      api_requests: 5,
      narrowed_to: narrowedTo,
    } as unknown as NonNullable<FiqhTurnType['run']>['answer'];
    return baseTurn({
      phase: 'done',
      summaryOutcome: 'shown',
      run: { id: 'run-1', status: 'done', progress: [], answer, error_code: null, out_of_scope: null },
      ...overrides,
    });
  }

  it('shows the status row and the note instead of the searched row', async () => {
    const view = await renderUi(<FiqhTurn onRetry={onRetry} turn={narrowedTurn(['hanbali'])} />);

    expect(view.getByText('حسب المذهب الذي سألت عنه: الحنابلة')).toBeOnTheScreen();
    expect(view.getByText('بحثنا في مذهب الحنابلة وحده لأنك سألت عنه. السؤال التالي يعود إلى المصادر التي اخترتها.')).toBeOnTheScreen();
    expect(view.queryByText(/بحثنا في ٥ أقسام من الكتب/)).toBeNull();
  });

  it('shows the search-all button only when a handler is given', async () => {
    const onSearchAll = jest.fn();
    const view = await renderUi(<FiqhTurn onRetry={onRetry} onSearchAll={onSearchAll} turn={narrowedTurn(['hanbali'])} />);

    fireEvent.press(view.getByRole('button', { name: 'ابحث في كل المذاهب' }));
    expect(onSearchAll).toHaveBeenCalledTimes(1);
  });

  it('passes searchAllDisabled to the button', async () => {
    const view = await renderUi(
      <FiqhTurn onRetry={onRetry} onSearchAll={() => {}} searchAllDisabled turn={narrowedTurn(['hanbali'])} />,
    );

    expect(view.getByRole('button', { name: 'ابحث في كل المذاهب' })).toHaveProp('accessibilityState', { disabled: true });
  });

  it('shows the note only once the turn is done, not while it is answering', async () => {
    const view = await renderUi(
      <FiqhTurn onRetry={onRetry} onSearchAll={() => {}} turn={narrowedTurn(['hanbali'], { phase: 'answering', summaryOutcome: 'pending' })} />,
    );

    expect(view.getByText('حسب المذهب الذي سألت عنه: الحنابلة')).toBeOnTheScreen();
    expect(view.queryByRole('button', { name: 'ابحث في كل المذاهب' })).toBeNull();
    expect(view.queryByText(/بحثنا في مذهب الحنابلة وحده/)).toBeNull();
  });

  it('keeps the searched row and no note for an answer that is not narrowed', async () => {
    const view = await renderUi(<FiqhTurn onRetry={onRetry} onSearchAll={() => {}} turn={narrowedTurn(null)} />);

    expect(view.getByText('بحثنا في ١ أقسام من الكتب')).toBeOnTheScreen();
    expect(view.queryByText(/حسب المذهب الذي سألت عنه/)).toBeNull();
    expect(view.queryByRole('button', { name: 'ابحث في كل المذاهب' })).toBeNull();
  });

  describe('answer modes and filtered sources (ADR 0114)', () => {
    function answerTurn(answer: Record<string, unknown>, overrides: Partial<FiqhTurnType> = {}): FiqhTurnType {
      return baseTurn({
        phase: 'done',
        summaryOutcome: 'shown',
        run: {
          id: 'run-1',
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
            elapsed_seconds: 1,
            api_requests: 2,
            ...answer,
          } as unknown as NonNullable<FiqhTurnType['run']>['answer'],
          error_code: null,
          out_of_scope: null,
        },
        ...overrides,
      });
    }

    const EMPTY_SECTION = { branch: 'hanbali', status: 'none', quotes: [], nearest: [], nearest_passages: [], error: null, counts: { dropped: 0, rejected: 0 } };

    it('shows a fast answer as its passages with the fixed line, and no searched row', async () => {
      const view = await renderUi(<FiqhTurn onRetry={onRetry} turn={answerTurn({ mode: 'fast' })} />);

      expect(view.getByText('أقرب النصوص من كل المصادر · نص واحد فيه دليل')).toBeOnTheScreen();
      expect(view.getByText('هذه أقرب النصوص إلى سؤالك، وليست عرضًا لأقوال المذاهب كلها.')).toBeOnTheScreen();
      expect(view.queryByText(/بحثنا في/)).toBeNull();
      expect(view.getByText(SUMMARY_SENTENCE, { exact: false })).toBeOnTheScreen();
    });

    it('asks for the detailed answer from a fast answer', async () => {
      const onShowDetailed = jest.fn();
      const view = await renderUi(<FiqhTurn onRetry={onRetry} onShowDetailed={onShowDetailed} turn={answerTurn({ mode: 'fast' })} />);

      fireEvent.press(view.getByRole('button', { name: 'عرض الإجابة المفصّلة' }));

      expect(onShowDetailed).toHaveBeenCalledTimes(1);
    });

    it('opens a passage of a fast answer through onCitationOpen', async () => {
      const onCitationOpen = jest.fn();
      const view = await renderUi(
        <FiqhTurn onCitationOpen={onCitationOpen} onRetry={onRetry} turn={answerTurn({ mode: 'fast' })} />,
      );

      fireEvent.press(view.getByRole('button', { name: /^فتح المقطع: / }));

      expect(onCitationOpen).toHaveBeenCalledWith(expect.objectContaining({ number: 1 }));
    });

    it('shows the pending line while a fast summary is written, and no summary yet', async () => {
      const view = await renderUi(
        <FiqhTurn onRetry={onRetry} turn={answerTurn({ mode: 'fast' }, { phase: 'answering', summaryOutcome: 'pending' })} />,
      );

      expect(view.queryByText(SUMMARY_SENTENCE, { exact: false })).toBeNull();
      expect(view.getByText('أقرب النصوص من كل المصادر · نص واحد فيه دليل')).toBeOnTheScreen();
    });

    it('shows the empty state for a filtered answer whose every source had no text', async () => {
      const view = await renderUi(
        <FiqhTurn
          onRetry={onRetry}
          onSearchAll={() => undefined}
          turn={answerTurn({ filtered: true, sections: [EMPTY_SECTION], summary: null }, { summaryOutcome: 'none' })}
        />,
      );

      expect(view.getByText('بحثنا في المصادر التي اخترتها: الحنابلة')).toBeOnTheScreen();
      expect(view.getByText('لم نجد نصًا في المصادر التي اخترتها. قد نجده في المصادر الأخرى.')).toBeOnTheScreen();
      expect(view.getByRole('button', { name: 'ابحث في كل المصادر' })).toBeOnTheScreen();
      expect(view.queryByText(/بحثنا في ١ أقسام/)).toBeNull();
    });

    it('reads a filtered answer with text like a normal answer, listing only its sections', async () => {
      const view = await renderUi(
        <FiqhTurn onRetry={onRetry} turn={answerTurn({ filtered: true, sections: [section('hanafi')] })} />,
      );

      expect(view.getByText('بحثنا في ١ أقسام من الكتب')).toBeOnTheScreen();
      expect(view.queryByText('ابحث في كل المصادر')).toBeNull();
      expect(view.queryByText(/بحثنا في المصادر التي اخترتها/)).toBeNull();
    });
  });

  describe('opening line and follow-up offers (ADR 0127)', () => {
    const OFFER = 'FIXTURE follow-up question?';

    function offersTurn(overrides: Partial<FiqhTurnType> = {}, answer: Record<string, unknown> = {}): FiqhTurnType {
      return baseTurn({
        phase: 'done',
        summaryOutcome: 'shown',
        run: {
          id: 'run-offers',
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
            offers: [OFFER],
            elapsed_seconds: 1,
            api_requests: 2,
            ...answer,
          } as unknown as NonNullable<FiqhTurnType['run']>['answer'],
          error_code: null,
          out_of_scope: null,
        },
        ...overrides,
      });
    }

    it('shows the opening line first in a detailed answer', async () => {
      const view = await renderUi(<FiqhTurn onRetry={onRetry} turn={offersTurn()} />);

      expect(view.getByTestId('fiqh-opening-line')).toHaveTextContent('بحثتُ لك في كتب الحنفية، ووجدتُ في كلٍّ منها نصًا في سؤالك. إليك ما وجدته:');
    });

    it('shows the opening line in a fast answer', async () => {
      const view = await renderUi(<FiqhTurn onRetry={onRetry} turn={offersTurn({}, { mode: 'fast' })} />);

      expect(view.getByTestId('fiqh-opening-line')).toHaveTextContent('إليك أقرب ما وجدته في الكتب والفتاوى، ومعه أدلته:');
    });

    it('shows no opening line while the answer is still being written', async () => {
      const view = await renderUi(<FiqhTurn onRetry={onRetry} turn={offersTurn({ phase: 'asking' }, {})} />);

      expect(view.queryByTestId('fiqh-opening-line')).toBeNull();
    });

    it('shows the follow-up offers when done, and asks one when it is pressed', async () => {
      const onAskFollowUp = jest.fn();
      const view = await renderUi(<FiqhTurn onAskFollowUp={onAskFollowUp} onRetry={onRetry} turn={offersTurn()} />);

      fireEvent.press(view.getByRole('button', { name: OFFER }));

      expect(onAskFollowUp).toHaveBeenCalledTimes(1);
      expect(onAskFollowUp).toHaveBeenCalledWith(OFFER);
    });

    it('shows the follow-up offers under a fast answer too', async () => {
      const onAskFollowUp = jest.fn();
      const view = await renderUi(
        <FiqhTurn onAskFollowUp={onAskFollowUp} onRetry={onRetry} turn={offersTurn({}, { mode: 'fast' })} />,
      );

      expect(view.getByRole('button', { name: OFFER })).toBeOnTheScreen();
    });

    it('shows no follow-up offers while the answer is still being written', async () => {
      const view = await renderUi(
        <FiqhTurn onAskFollowUp={jest.fn()} onRetry={onRetry} turn={offersTurn({ phase: 'answering', summaryOutcome: 'pending' })} />,
      );

      expect(view.queryByRole('button', { name: OFFER })).toBeNull();
    });

    it('shows no follow-up offers when no ask handler is given', async () => {
      const view = await renderUi(<FiqhTurn onRetry={onRetry} turn={offersTurn()} />);

      expect(view.queryByRole('button', { name: OFFER })).toBeNull();
    });

    it('shows no follow-up offers for an answer saved before the field existed', async () => {
      const view = await renderUi(
        <FiqhTurn onAskFollowUp={jest.fn()} onRetry={onRetry} turn={offersTurn({}, { offers: undefined })} />,
      );

      expect(view.queryByRole('button', { name: OFFER })).toBeNull();
      expect(view.getByTestId('fiqh-opening-line')).toBeOnTheScreen();
    });

    it('disables the follow-up offers while searching is disabled', async () => {
      const view = await renderUi(
        <FiqhTurn onAskFollowUp={jest.fn()} onRetry={onRetry} searchAllDisabled turn={offersTurn()} />,
      );

      expect(view.getByRole('button', { name: OFFER })).toBeDisabled();
    });
  });
});

// A partial answer (ADR 0131): the sections so far, the branches still searched, and the run's progress.
describe('FiqhTurn partial answer (ADR 0131)', () => {
  const onRetry = jest.fn();
  const onCitationOpen = jest.fn();
  const PASSAGE_2 = 'نص تجريبي ٢ — ليس حكمًا';
  const SECOND_SENTENCE = 'جملة تجريبية ثانية ليست حكمًا';
  const OFFER = 'FIXTURE follow-up question?';

  // A section with one quote, numbered; the quote's text is a placeholder (ADR 0106).
  function sectionWithQuote(branch: FiqhSection['branch'], text: string, number: number): FiqhSection {
    return { ...section(branch), quotes: [quote(number, text)] };
  }

  function answerOf(overrides: Record<string, unknown>) {
    return {
      question: QUESTION,
      summary: null,
      summary_dropped: false,
      summary_pending: true,
      pending_sections: [],
      focus_pending: false,
      sections: [],
      narrowed_to: null,
      mode: 'detailed',
      filtered: false,
      offers: [],
      elapsed_seconds: 1,
      api_requests: 1,
      ...overrides,
    } as unknown as NonNullable<FiqhTurnType['run']>['answer'];
  }

  function partialTurn(sections: FiqhSection[], pending: FiqhSection['branch'][]): FiqhTurnType {
    return baseTurn({
      phase: 'answering',
      summaryOutcome: 'pending',
      run: {
        id: 'run-partial',
        status: 'running',
        progress: [{ stage: 'retrieve', branch: pending[0] ?? null, at_ms: 10 }],
        answer: answerOf({ sections, pending_sections: pending }),
        error_code: null,
        out_of_scope: null,
      },
    });
  }

  function doneTurn(summary: { sentences: { text: string; cites: number[] }[] }, offers: string[]): FiqhTurnType {
    return baseTurn({
      phase: 'done',
      summaryOutcome: 'shown',
      run: {
        id: 'run-done',
        status: 'done',
        progress: [],
        answer: answerOf({ summary, summary_pending: false, sections: [sectionWithQuote('hanafi', PASSAGE, 1)], offers }),
        error_code: null,
        out_of_scope: null,
      },
    });
  }

  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(useReducedMotion).mockReturnValue(true);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('shows the sections so far, counts the pending ones, and no opening line', async () => {
    const view = await renderUi(
      <FiqhTurn onCitationOpen={onCitationOpen} onRetry={onRetry} reveal turn={partialTurn([section('hanafi')], ['maliki', 'shafii'])} />,
    );

    expect(view.getByText('الحنفية')).toBeOnTheScreen();
    expect(view.queryByText('المالكية')).toBeNull();
    expect(view.getByText('بحثنا في ٣ أقسام من الكتب')).toBeOnTheScreen();
    expect(view.queryByTestId('fiqh-opening-line')).toBeNull();
  });

  it('shows the progress list under the sections, not the summary status, once they are written', async () => {
    const view = await renderUi(
      <FiqhTurn onCitationOpen={onCitationOpen} onRetry={onRetry} reveal turn={partialTurn([section('hanafi')], ['maliki'])} />,
    );

    expect(view.getByTestId('fiqh-progress')).toBeOnTheScreen();
    expect(view.queryByTestId('fiqh-summary-status')).toBeNull();
  });

  it('keeps the progress list back until the shown sections are written', async () => {
    jest.useFakeTimers();
    jest.mocked(useReducedMotion).mockReturnValue(false);

    const view = await renderUi(
      <FiqhTurn
        onCitationOpen={onCitationOpen}
        onRetry={onRetry}
        reveal
        turn={partialTurn([sectionWithQuote('hanafi', PASSAGE, 1)], ['maliki'])}
      />,
    );

    expect(view.queryByTestId('fiqh-progress')).toBeNull();

    for (let step = 0; step < 400 && view.queryByTestId('fiqh-progress') === null; step += 1) {
      await act(async () => {
        jest.advanceTimersByTime(REVEAL_STEP_MS);
      });
    }

    expect(view.getByTestId('fiqh-section-hanafi-chip-0')).toBeOnTheScreen();
    expect(view.queryByTestId('fiqh-summary-status')).toBeNull();
  });

  it('shows the pending summary line when nothing is pending (today behaviour)', async () => {
    const view = await renderUi(
      <FiqhTurn onCitationOpen={onCitationOpen} onRetry={onRetry} reveal turn={partialTurn([section('hanafi')], [])} />,
    );

    expect(view.getByTestId('fiqh-summary-status')).toBeOnTheScreen();
    expect(view.queryByTestId('fiqh-progress')).toBeNull();
    expect(view.getByTestId('fiqh-opening-line')).toBeOnTheScreen();
  });

  // Real timers here: under fake timers React does not re-render a reveal that starts after a prop change (test harness only).
  it('reveals a section that arrives after the shown ones were written, next', async () => {
    jest.mocked(useReducedMotion).mockReturnValue(false);

    const first = partialTurn([sectionWithQuote('hanafi', PASSAGE, 1)], ['maliki', 'shafii']);
    const view = await renderUi(<FiqhTurn onCitationOpen={onCitationOpen} onRetry={onRetry} reveal turn={first} />);
    await waitFor(() => expect(view.getByTestId('fiqh-progress')).toBeOnTheScreen(), { timeout: 5000 });

    // The next section arrives: it is not written yet, its citation chip waits for its text.
    const second = partialTurn([sectionWithQuote('hanafi', PASSAGE, 1), sectionWithQuote('maliki', PASSAGE_2, 2)], ['shafii']);
    view.rerender(
      <ThemeProvider name="light">
        <FiqhTurn onCitationOpen={onCitationOpen} onRetry={onRetry} reveal turn={second} />
      </ThemeProvider>,
    );

    await waitFor(() => expect(view.getByTestId('fiqh-section-maliki-quote-0')).toBeOnTheScreen());
    expect(view.queryByTestId('fiqh-section-maliki-chip-0')).toBeNull();

    await waitFor(() => expect(view.getByTestId('fiqh-section-maliki-chip-0')).toBeOnTheScreen(), { timeout: 5000 });
    expect(view.getByText('بحثنا في ٣ أقسام من الكتب')).toBeOnTheScreen();
  });

  it('shows the follow-up offers only after the summary is written (reveal on)', async () => {
    jest.mocked(useReducedMotion).mockReturnValue(false);

    const turn = doneTurn({ sentences: [{ text: SUMMARY_SENTENCE, cites: [1] }, { text: SECOND_SENTENCE, cites: [] }] }, [OFFER]);
    const view = await renderUi(
      <FiqhTurn onAskFollowUp={jest.fn()} onCitationOpen={onCitationOpen} onRetry={onRetry} reveal turn={turn} />,
    );

    await waitFor(() => expect(view.getByTestId('fiqh-summary')).toBeOnTheScreen(), { timeout: 5000 });
    expect(view.queryByRole('button', { name: OFFER })).toBeNull();

    await waitFor(() => expect(view.getByRole('button', { name: OFFER })).toBeOnTheScreen(), { timeout: 5000 });
    expect(view.getByText(SECOND_SENTENCE, { exact: false })).toBeOnTheScreen();
  });
});
