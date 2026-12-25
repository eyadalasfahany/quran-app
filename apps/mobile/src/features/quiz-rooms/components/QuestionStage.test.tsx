import { readFileSync } from 'fs';
import { join } from 'path';

import { fireEvent, screen } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';

import { renderUi, flatStyle } from '../../../../jest/render-ui';
import { LANDSCAPE_PHONE, resetWindowSize, setWindowSize } from '../../../../jest/window-size';

import { QuestionStage, type QuestionStageView } from './QuestionStage';
import type { RoomAnswerMarkView } from './types';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 59 }),
}));

// The timer placement is measured on a device; here the test says whether the ring is pinned to the top bar.
let mockPinned = false;
jest.mock('../hooks/useTimerPlacement', () => ({
  useTimerPlacement: () => ({
    pinned: mockPinned,
    slotRef: { current: null },
    viewportRef: { current: null },
    onMeasure: () => undefined,
  }),
}));

const HIDDEN = { includeHiddenElements: true };
const BIG_TIMER = 'question-stage-question-timer';
const PINNED_TIMER = 'question-stage-timer-pinned';

const VIEW: QuestionStageView = {
  key: 'q-1',
  questionKey: 'al-fatiha/1/1',
  category: 'فئة تجريبية',
  difficulty: 1,
  text: 'نص تجريبي ١ — ليس آية',
  options: [
    { position: 0, text: 'خيار تجريبي أ' },
    { position: 1, text: 'خيار تجريبي ب' },
    { position: 2, text: 'خيار تجريبي ج' },
  ],
  startsAtMs: 0,
  closesAtMs: 10_000,
};

const ANSWERS: RoomAnswerMarkView[] = [
  { seat: 1, icon: 'crescent', name: null, team: null, answered: true, correct: null, position: null },
  { seat: 2, icon: 'palm', name: null, team: null, answered: false, correct: null, position: null },
];

function stage(overrides: Partial<Parameters<typeof QuestionStage>[0]> = {}) {
  const onAnswer = jest.fn();
  const onClose = jest.fn();
  const props = {
    view: VIEW,
    number: 1,
    total: 5,
    scoreLine: 'نقاطك ٠',
    chosen: null,
    answers: ANSWERS,
    answeredLabel: 'أجاب ١ من ٢',
    reveal: null,
    now: () => 0,
    onAnswer,
    leadingLabel: 'أغلق الغرفة',
    onClose,
    ...overrides,
  };
  return { props, onAnswer, onClose };
}

beforeEach(() => {
  mockPinned = false;
});

afterEach(() => {
  resetWindowSize();
});

describe('QuestionStage', () => {
  it('shows exactly one big timer while the question is open, and no pinned timer', async () => {
    const { props } = stage();
    await renderUi(<QuestionStage {...props} />);
    expect(screen.getAllByTestId(BIG_TIMER, HIDDEN)).toHaveLength(1);
    expect(screen.queryByTestId(PINNED_TIMER, HIDDEN)).toBeNull();
  });

  it('moves the 56 pt timer into the top bar when the placement says it is pinned, and drops the big one', async () => {
    mockPinned = true;
    const { props } = stage();
    await renderUi(<QuestionStage {...props} />);
    expect(screen.queryByTestId(BIG_TIMER, HIDDEN)).toBeNull();
    expect(flatStyle(screen.getByTestId(PINNED_TIMER, HIDDEN).props.style)).toEqual(expect.objectContaining({ height: 56, width: 56 }));
    expect(screen.getAllByTestId(PINNED_TIMER, HIDDEN)).toHaveLength(1);
  });

  it('draws no timer in the reveal', async () => {
    const { props } = stage({ reveal: { rightPosition: 1, verdict: 'right', line: 'أصاب ١ من ٥' } });
    await renderUi(<QuestionStage {...props} />);
    expect(screen.queryByTestId(BIG_TIMER, HIDDEN)).toBeNull();
    expect(screen.queryByTestId(PINNED_TIMER, HIDDEN)).toBeNull();
  });

  it('answers once by a tap on an option, with its position', async () => {
    const { props, onAnswer } = stage();
    await renderUi(<QuestionStage {...props} />);
    await fireEvent.press(screen.getByRole('radio', { name: 'خيار تجريبي ب' }));
    expect(onAnswer).toHaveBeenCalledTimes(1);
    expect(onAnswer).toHaveBeenCalledWith(1);
  });

  it('does not let an option be pressed when there is no onAnswer', async () => {
    const { props, onAnswer } = stage({ onAnswer: undefined });
    await renderUi(<QuestionStage {...props} />);
    const option = screen.getByRole('radio', { name: 'خيار تجريبي ب' });
    expect(option.props.onPress).toBeUndefined();
    expect(onAnswer).not.toHaveBeenCalled();
  });

  it('shows the answer strip with its count when the room has members', async () => {
    const { props } = stage();
    await renderUi(<QuestionStage {...props} />);
    expect(screen.getByLabelText('أجاب ١ من ٢')).toBeTruthy();
  });

  it('shows no answer strip when there are no answers (a challenge)', async () => {
    const { props } = stage({ answers: [], answeredLabel: '' });
    await renderUi(<QuestionStage {...props} />);
    expect(screen.queryByTestId('question-stage-question-answers', HIDDEN)).toBeNull();
  });

  it('shows the question number and total, the score line, and calls back once on close', async () => {
    const { props, onClose } = stage();
    await renderUi(<QuestionStage {...props} />);
    expect(screen.getByText('السؤال ١ من ٥')).toBeTruthy();
    expect(screen.getByText('نقاطك ٠')).toBeTruthy();
    const close = screen.getByRole('button', { name: 'أغلق الغرفة' });
    await fireEvent.press(close);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows the verdict and the next-question bar in the reveal', async () => {
    const next = { atMs: 12_000, label: 'السؤال التالي بعد لحظات' };
    const { props } = stage({ reveal: { rightPosition: 1, verdict: 'right', line: 'أصاب ١ من ٥', next } });
    await renderUi(<QuestionStage {...props} />);
    expect(screen.getByText('أحسنت')).toBeTruthy();
    expect(screen.getByText('أصاب ١ من ٥')).toBeTruthy();
    expect(screen.getByTestId('question-stage-next', HIDDEN)).toBeTruthy();
  });

  it('shows the challenge action in the reveal when the reader presses on', async () => {
    const { props } = stage({
      reveal: { rightPosition: 0, verdict: 'wrong', line: 'أصاب ٠ من ٥' },
      action: <ActionStub />,
    });
    await renderUi(<QuestionStage {...props} />);
    expect(screen.getByRole('button', { name: 'السؤال التالي' })).toBeTruthy();
    expect(screen.queryByTestId('question-stage-next', HIDDEN)).toBeNull();
  });

  it('shows the challenge action while the question is open, and no footer when there is none', async () => {
    const { props } = stage({ action: <ActionStub /> });
    await renderUi(<QuestionStage {...props} />);
    expect(screen.getByRole('button', { name: 'السؤال التالي' })).toBeTruthy();
    expect(screen.queryByTestId('question-stage-next', HIDDEN)).toBeNull();
  });

  it('runs the reveal bar over the 4 s before the next question, from its start to its end', async () => {
    const next = { atMs: 12_000, label: 'السؤال التالي بعد لحظات' };
    // The pause starts 4 s before the next question: at 10 s the bar is half way (12 s - 4 s = 8 s, so 10 s is the middle).
    const { props } = stage({ now: () => 10_000, reveal: { rightPosition: 1, verdict: 'right', line: 'أصاب ١ من ٥', next } });
    await renderUi(<QuestionStage {...props} />);
    expect(screen.getByTestId('question-stage-next-bar', HIDDEN).props.accessibilityValue).toEqual({ min: 0, max: 100, now: 50 });
  });

  it('reads the words in English and lays out LTR', async () => {
    const { props } = stage({ scoreLine: 'Your score 0', leadingLabel: 'Close the room' });
    await renderUi(<QuestionStage {...props} />, { locale: 'en' });
    expect(screen.getByText('Question 1 of 5')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Close the room' })).toBeTruthy();
  });

  it('keeps one big timer in a short window (landscape) and one in a wide window', async () => {
    setWindowSize(LANDSCAPE_PHONE.width, LANDSCAPE_PHONE.height);
    const { props } = stage();
    const short = await renderUi(<QuestionStage {...props} />);
    expect(screen.getAllByTestId(BIG_TIMER, HIDDEN)).toHaveLength(1);
    short.unmount();

    setWindowSize(1024, 1366);
    await renderUi(<QuestionStage {...props} />);
    expect(screen.getAllByTestId(BIG_TIMER, HIDDEN)).toHaveLength(1);
  });

  it('uses no raw hex colour in its source', () => {
    expect(readFileSync(join(__dirname, 'QuestionStage.tsx'), 'utf8')).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});

function ActionStub() {
  return (
    <Pressable accessibilityRole="button" onPress={() => undefined}>
      <Text>السؤال التالي</Text>
    </Pressable>
  );
}
