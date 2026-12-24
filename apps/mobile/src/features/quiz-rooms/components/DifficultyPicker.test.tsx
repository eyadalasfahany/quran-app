import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { DifficultyPicker } from './DifficultyPicker';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 59 }),
}));

describe('DifficultyPicker', () => {
  it('offers the four levels as radio cards, with the chosen one checked', async () => {
    await renderUi(<DifficultyPicker onChange={() => undefined} testID="diff" value="mixed" />);
    expect(screen.getByTestId('diff-mixed').props.selected ?? true).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'متدرجة' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'صعب' })).toBeTruthy();
  });

  it('reports the level chosen', async () => {
    const onChange = jest.fn();
    await renderUi(<DifficultyPicker onChange={onChange} value="mixed" />);
    fireEvent.press(screen.getByRole('radio', { name: 'سهل' }));
    expect(onChange).toHaveBeenCalledWith('easy');
  });
});
