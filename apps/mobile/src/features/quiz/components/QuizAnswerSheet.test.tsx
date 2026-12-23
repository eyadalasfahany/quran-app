import { act, fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import { useAnswerFromList, type UseAnswerFromList } from '../data/hooks/useAnswerFromList';
import type { QuizAnswer, QuizQuestion } from '../data/types';

import { QuizAnswerSheet } from './QuizAnswerSheet';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
// The sheet's own modal is not under test: render its content in place, with controls that run the action at once.
jest.mock('@/features/reader/components/ModalSheet', () => ({
  ModalSheet: ({ visible, children }: { visible: boolean; children: (controls: unknown) => unknown }) =>
    visible ? children({ close: () => undefined, closeThen: (action: () => void) => action(), expand: () => undefined }) : null,
}));
jest.mock('../data/hooks/useAnswerFromList', () => ({ useAnswerFromList: jest.fn() }));

const QUESTION: QuizQuestion = {
  key: 'q-1',
  categorySlug: 'tafsir',
  categoryName: 'التفسير',
  difficulty: 1,
  text: 'كم عدد سور القرآن الكريم؟',
  options: [
    { position: 0, text: 'مئة', isRight: false },
    { position: 1, text: 'مئة وأربعة عشر', isRight: true },
  ],
  verseKey: '2:255',
  explanation: 'توضيح',
  explanationSource: null,
  explanationSourceId: null,
} as unknown as QuizQuestion;

function answer(over: Partial<QuizAnswer>): QuizAnswer {
  return { id: 'a', questionKey: 'q-1', category: 'tafsir', climbId: null, chosen: 0, correct: false, answeredAt: Date.now(), date: '', ...over };
}

function setHook(value: Partial<UseAnswerFromList>) {
  jest.mocked(useAnswerFromList).mockReturnValue({ question: QUESTION, answers: [], answer: () => true, ...value });
}

describe('QuizAnswerSheet', () => {
  beforeEach(() => mockPush.mockClear());

  it('an unanswered question shows its options and «تأكيد الإجابة», disabled until a choice', async () => {
    setHook({});
    await renderUi(<QuizAnswerSheet onClose={() => undefined} questionKey="q-1" visible />);
    expect(screen.getByRole('radio', { name: 'مئة' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'تأكيد الإجابة' }).props.accessibilityState.disabled).toBe(true);
  });

  it('answers with the chosen option when confirmed', async () => {
    const answerFn = jest.fn(() => true);
    setHook({ answer: answerFn });
    await renderUi(<QuizAnswerSheet onClose={() => undefined} questionKey="q-1" visible />);
    await act(async () => {
      fireEvent.press(screen.getByRole('radio', { name: 'مئة وأربعة عشر' }));
    });
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'تأكيد الإجابة' }));
    });
    expect(answerFn).toHaveBeenCalledWith(1);
  });

  it('an answered question shows the reader’s answers, the explanation, the credit and the report', async () => {
    setHook({ answers: [answer({ chosen: 0, correct: false, answeredAt: Date.now() })] });
    await renderUi(<QuizAnswerSheet onClose={() => undefined} questionKey="q-1" visible />);
    expect(screen.getByText('إجاباتك عن هذا السؤال')).toBeTruthy();
    expect(screen.getByText('توضيح')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'الدرر السنية' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'أبلغ عن خطأ في السؤال' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'تأكيد الإجابة' })).toBeNull();
  });

  it('opens the tafsir of the verse, closing the sheet first', async () => {
    setHook({ answers: [answer({})] });
    await renderUi(<QuizAnswerSheet onClose={() => undefined} questionKey="q-1" visible />);
    fireEvent.press(screen.getByRole('button', { name: 'الآية وتفسيرها، تُفتح داخل طيبة' }));
    expect(mockPush).toHaveBeenCalledWith('/tafsir/2:255');
  });

  it('opens the suggestions form with the question key', async () => {
    setHook({ answers: [answer({})] });
    await renderUi(<QuizAnswerSheet onClose={() => undefined} questionKey="q-1" visible />);
    fireEvent.press(screen.getByRole('button', { name: 'أبلغ عن خطأ في السؤال' }));
    expect(mockPush).toHaveBeenCalledWith('/settings/suggest?quiz=q-1');
  });

  it('shows nothing when the pack does not hold the question', async () => {
    setHook({ question: null });
    await renderUi(<QuizAnswerSheet onClose={() => undefined} questionKey="x" visible />);
    expect(screen.queryByRole('radio')).toBeNull();
  });
});
