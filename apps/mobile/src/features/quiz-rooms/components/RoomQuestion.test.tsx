import { fireEvent, screen } from '@testing-library/react-native';
import { Text, View } from 'react-native';

import { renderUi } from '../../../../jest/render-ui';

import { RoomQuestion } from './RoomQuestion';

const A = 'نص تجريبي أ — ليس قرآنًا';
const B = 'نص تجريبي ب — ليس قرآنًا';
const C = 'نص تجريبي ج — ليس قرآنًا';
const OPTIONS = [
  { position: 0, text: A },
  { position: 1, text: B },
  { position: 2, text: C },
];
const BASE = {
  layout: 'phone' as const,
  category: 'التفسير',
  difficulty: 1 as const,
  text: 'سؤال تجريبي — ليس سؤالًا دينيًا',
  options: OPTIONS,
  startsAtMs: 0,
  closesAtMs: 10_000,
  now: () => 0,
  spokenLeft: (seconds: number) => `بقي ${seconds}`,
  answers: [{ seat: 1, icon: 'crescent' as const, name: null, team: null, answered: false, correct: null }],
  answeredLabel: 'أجاب ٠ من ١',
};

describe('RoomQuestion', () => {
  it('draws the ring under the card while the question is open', async () => {
    await renderUi(<RoomQuestion {...BASE} chosen={null} phase="open" testID="q" />);
    expect(screen.getByTestId('q-timer', { includeHiddenElements: true })).toBeTruthy();
  });

  it('answers by a tap while open', async () => {
    const onSelect = jest.fn();
    await renderUi(<RoomQuestion {...BASE} chosen={null} onSelect={onSelect} phase="open" testID="q" />);
    fireEvent.press(screen.getByRole('radio', { name: B }));
    expect(onSelect).toHaveBeenCalledWith(1);
  });

  it('keeps the ring after an answer, and shows the chosen option checked', async () => {
    await renderUi(<RoomQuestion {...BASE} chosen={2} onSelect={() => undefined} phase="open" testID="q" />);
    expect(screen.getByTestId('q-timer', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByRole('radio', { name: `${C}، مختارة` }).props.accessibilityState.checked).toBe(true);
  });

  it('locks every option after a wrong answer in the fastest mode', async () => {
    const onSelect = jest.fn();
    await renderUi(<RoomQuestion {...BASE} chosen={0} lockedWrong onSelect={onSelect} phase="open" testID="q" />);
    expect(screen.getByRole('radio', { name: `${A}، إجابة خاطئة` })).toBeTruthy();
    fireEvent.press(screen.getByRole('radio', { name: B }));
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('drops the ring in the reveal; the verdict stands above the card and the footer under the options', async () => {
    await renderUi(
      <RoomQuestion {...BASE} chosen={0} footer={<View testID="footer-here"><Text>footer-here</Text></View>} phase="reveal" rightPosition={1} testID="q" verdict={<View testID="verdict-here"><Text>verdict-here</Text></View>} />,
    );
    expect(screen.queryByTestId('q-timer', { includeHiddenElements: true })).toBeNull();
    expect(screen.queryByTestId('q-slot', { includeHiddenElements: true })).toBeNull();
    expect(screen.getByRole('radio', { name: `${B}، إجابة صحيحة` })).toBeTruthy();
    expect(screen.getByText('الإجابة الصحيحة')).toBeTruthy();
    expect(screen.getByText('إجابتك')).toBeTruthy();
    expect(order(['verdict-here', 'q-card', 'q-option-1', 'footer-here'])).toEqual(['verdict-here', 'q-card', 'q-option-1', 'footer-here']);
  });

  it('shows the members who were right as marks on the right option', async () => {
    const answers = [{ seat: 1, icon: 'crescent' as const, name: null, team: null, answered: true, correct: true }];
    await renderUi(<RoomQuestion {...BASE} answers={answers} chosen={0} phase="reveal" rightPosition={1} testID="q" />);
    expect(screen.getByTestId('q-option-1')).toBeTruthy();
  });

  it('puts the card and the ring first, then the options, in landscape (first in RTL is on the right)', async () => {
    await renderUi(<RoomQuestion {...BASE} chosen={null} layout="landscape" phase="open" testID="q" />);
    expect(screen.getByTestId('q-timer', { includeHiddenElements: true })).toBeTruthy();
    expect(order(['q-card', 'q-slot', 'q-option-0'])).toEqual(['q-card', 'q-slot', 'q-option-0']);
  });

  it('keeps the place of the ring when it is pinned, and does not draw it there', async () => {
    await renderUi(<RoomQuestion {...BASE} chosen={null} phase="open" testID="q" timerPinned />);
    expect(screen.queryByTestId('q-timer', { includeHiddenElements: true })).toBeNull();
    expect(screen.getByTestId('q-slot', { includeHiddenElements: true })).toBeTruthy();
  });

  it('reports the slot layout to the screen that measures it', async () => {
    const onTimerLayout = jest.fn();
    await renderUi(<RoomQuestion {...BASE} chosen={null} onTimerLayout={onTimerLayout} phase="open" testID="q" />);
    fireEvent(screen.getByTestId('q-slot', { includeHiddenElements: true }), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 104 } } });
    expect(onTimerLayout).toHaveBeenCalled();
  });
});

/** The test ids among `ids` in the order they are drawn, to check the layout's order. */
function order(ids: string[]): string[] {
  const seen: string[] = [];
  const walk = (node: unknown): void => {
    if (node === null || typeof node !== 'object') return;
    const element = node as { props?: { testID?: string }; children?: unknown[] };
    const id = element.props?.testID;
    if (id !== undefined && ids.includes(id) && !seen.includes(id)) seen.push(id);
    for (const child of element.children ?? []) walk(child);
  };
  walk(screen.toJSON());
  return seen;
}

describe('RoomQuestion in the fastest mode after a wrong answer', () => {
  it('shows the waiting note in place of who has answered', async () => {
    await renderUi(
      <RoomQuestion {...BASE} chosen={0} lockedTitle="انتظر السؤال التالي" lockedLine="سطر تجريبي" lockedWrong phase="open" testID="q" />,
    );
    expect(screen.getByText('انتظر السؤال التالي')).toBeTruthy();
    expect(screen.queryByTestId('q-answers', { includeHiddenElements: true })).toBeNull();
  });
});
