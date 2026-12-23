import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { QuizQuestionRow } from './QuizQuestionRow';

describe('QuizQuestionRow', () => {
  it('shows the question and «category · difficulty»', async () => {
    await renderUi(<QuizQuestionRow categoryName="التفسير" difficulty={1} onPress={() => undefined} questionText="كم عدد سور القرآن الكريم؟" state="new" />);
    expect(screen.getByText('كم عدد سور القرآن الكريم؟')).toBeTruthy();
    expect(screen.getByText('التفسير · سهل')).toBeTruthy();
  });

  it('opens the question on press', async () => {
    const onPress = jest.fn();
    await renderUi(<QuizQuestionRow categoryName="c" difficulty={2} onPress={onPress} questionText="Q" state="right" testID="row" />);
    fireEvent.press(screen.getByTestId('row'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('reads the English difficulty in the English app', async () => {
    await renderUi(<QuizQuestionRow categoryName="Tafsir" difficulty={3} onPress={() => undefined} questionText="Q" state="wrong" />, { locale: 'en' });
    expect(screen.getByText('Tafsir · Hard')).toBeTruthy();
  });
});
