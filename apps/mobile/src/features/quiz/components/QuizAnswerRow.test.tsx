import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { QuizAnswerRow } from './QuizAnswerRow';

const QUESTION = 'كم عدد سور القرآن الكريم؟';

describe('QuizAnswerRow', () => {
  it('shows the question, the reader’s answer and the right one when it was wrong', async () => {
    await renderUi(<QuizAnswerRow correct={false} onPress={() => undefined} questionText={QUESTION} rightAnswer="١١٤ سورة" yourAnswer="١٢٠ سورة" />);
    expect(screen.getByText(QUESTION)).toBeTruthy();
    expect(screen.getByText(/إجابتك: ١٢٠ سورة/)).toBeTruthy();
    expect(screen.getByText(/الصحيحة: ١١٤ سورة/)).toBeTruthy();
  });

  it('shows only the reader’s answer when it was right', async () => {
    await renderUi(<QuizAnswerRow correct onPress={() => undefined} questionText={QUESTION} rightAnswer="١١٤ سورة" yourAnswer="١١٤ سورة" />);
    expect(screen.queryByText(/الصحيحة:/)).toBeNull();
  });

  it('opens the answer on press', async () => {
    const onPress = jest.fn();
    await renderUi(<QuizAnswerRow correct onPress={onPress} questionText={QUESTION} rightAnswer="x" testID="row" yourAnswer="x" />);
    fireEvent.press(screen.getByTestId('row'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('is a button whose label speaks the question and the answers', async () => {
    await renderUi(<QuizAnswerRow correct={false} onPress={() => undefined} questionText={QUESTION} rightAnswer="R" yourAnswer="Y" />);
    expect(screen.getByRole('button', { name: new RegExp(QUESTION) })).toBeTruthy();
  });
});
