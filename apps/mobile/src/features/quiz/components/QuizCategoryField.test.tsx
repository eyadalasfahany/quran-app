import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { QuizCategoryField } from './QuizCategoryField';

describe('QuizCategoryField', () => {
  it('reads the category and opens the choice', async () => {
    const onPress = jest.fn();
    await renderUi(<QuizCategoryField onPress={onPress} value="كل الأقسام" />);
    fireEvent.press(screen.getByRole('button', { name: 'القسم، كل الأقسام' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('reads in English', async () => {
    await renderUi(<QuizCategoryField onPress={() => undefined} value="All categories" />, { locale: 'en' });
    expect(screen.getByText('Category')).toBeTruthy();
  });
});
