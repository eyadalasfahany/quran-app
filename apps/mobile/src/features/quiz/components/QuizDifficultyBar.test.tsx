import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { QuizDifficultyBar } from './QuizDifficultyBar';

describe('QuizDifficultyBar', () => {
  it('draws 10 easy segments and fills one fewer than the question number', async () => {
    await renderUi(<QuizDifficultyBar number={7} testID="bar" />);
    const bar = screen.getByTestId('bar');
    expect(bar.props.accessibilityValue).toEqual({ max: 10, min: 0, now: 6 });
    expect(screen.getByText('سهل')).toBeTruthy();
    expect(screen.getByText('يبدأ المتوسط من السؤال ١١')).toBeTruthy();
  });

  it('draws 15 medium segments from question 11', async () => {
    await renderUi(<QuizDifficultyBar number={11} testID="bar" />);
    expect(screen.getByTestId('bar').props.accessibilityValue).toEqual({ max: 15, min: 0, now: 0 });
    expect(screen.getByText('متوسط')).toBeTruthy();
  });

  it('shows only «صعب» with no segments from question 26', async () => {
    await renderUi(<QuizDifficultyBar number={26} testID="bar" />);
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.getByText('صعب')).toBeTruthy();
  });

  it('reads in English with the English labels', async () => {
    await renderUi(<QuizDifficultyBar number={3} />, { locale: 'en' });
    expect(screen.getByText('Easy')).toBeTruthy();
  });
});
