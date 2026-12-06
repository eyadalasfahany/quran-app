import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { renderUi } from '../../../../jest/render-ui';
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
  };
}

function section(branch: 'hanafi' | 'maliki' | 'shafii' | 'hanbali' | 'fatwas' = 'hanafi'): FiqhSection {
  return {
    branch,
    status: 'answered',
    quotes: branch === 'hanafi' ? [quote(1, PASSAGE)] : [],
    nearest: [],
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
            sections: [section('hanafi'), section('maliki'), section('shafii'), section('hanbali'), section('fatwas')],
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
            sections: [section('hanafi')],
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
      expect(onCitationOpen).toHaveBeenCalledWith(expect.objectContaining({ quote: PASSAGE }));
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
            sections: [section('hanafi'), section('maliki')],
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
              sections: [section('hanafi'), section('maliki')],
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
            sections: [section('hanafi'), section('maliki')],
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
            sections: [section('hanafi')],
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
            sections: [section('hanafi')],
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
