import { act, fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { QuizCategorySheet } from './QuizCategorySheet';

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }) }));

const CATEGORIES = [
  { slug: 'hadith', name: 'الحديث', total: 179 },
  { slug: 'prophets', name: 'قصص الأنبياء', total: 362 },
];

function sheet(props: Partial<Parameters<typeof QuizCategorySheet>[0]> = {}) {
  return <QuizCategorySheet categories={CATEGORIES} onClose={() => undefined} onSelect={() => undefined} selected={null} visible {...props} />;
}

describe('QuizCategorySheet', () => {
  it('lists all categories together first, then each one with its number of questions', async () => {
    await renderUi(sheet());
    expect(screen.getAllByRole('radio').map((row) => row.props.accessibilityLabel)).toEqual([
      'كل الأقسام، ٥٤١ سؤالًا',
      'الحديث، ١٧٩ سؤالًا',
      'قصص الأنبياء، ٣٦٢ سؤالًا',
    ]);
  });

  it('marks the chosen one', async () => {
    await renderUi(sheet({ selected: 'hadith' }));
    expect(screen.getByTestId('quiz-category-sheet-hadith').props.accessibilityState).toEqual({ checked: true });
    expect(screen.getByTestId('quiz-category-sheet-all').props.accessibilityState).toEqual({ checked: false });
  });

  it('chooses a category, and all of them as null', async () => {
    jest.useFakeTimers();
    const onSelect = jest.fn();
    const view = await renderUi(sheet({ onSelect }));
    await fireEvent.press(screen.getByTestId('quiz-category-sheet-prophets'));
    await act(async () => jest.advanceTimersByTime(1000));
    expect(onSelect).toHaveBeenLastCalledWith('prophets');
    await act(async () => view.unmount());
    await renderUi(sheet({ onSelect, selected: 'prophets' }));
    await fireEvent.press(screen.getByTestId('quiz-category-sheet-all'));
    await act(async () => jest.advanceTimersByTime(1000));
    expect(onSelect).toHaveBeenLastCalledWith(null);
    jest.useRealTimers();
  });
});
