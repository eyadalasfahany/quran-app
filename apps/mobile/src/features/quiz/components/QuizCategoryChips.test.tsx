import { act, fireEvent } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { QuizCategoryChips } from './QuizCategoryChips';

const CATEGORIES = [
  { slug: 'tafsir', name: 'التفسير' },
  { slug: 'hadith', name: 'الحديث' },
];

describe('QuizCategoryChips', () => {
  it('shows «الكل» first and one chip per category, in order', async () => {
    const view = await renderUi(<QuizCategoryChips allLabel="الكل" categories={CATEGORIES} onSelect={() => undefined} selected={null} testID="chips" />);
    expect(view.getByRole('button', { name: 'الكل' }).props.accessibilityState.selected).toBe(true);
    expect(view.getByRole('button', { name: 'التفسير' })).toBeTruthy();
    expect(view.getByRole('button', { name: 'الحديث' })).toBeTruthy();
  });

  it('reports the slug of the category pressed, and null for «الكل»', async () => {
    const onSelect = jest.fn();
    const view = await renderUi(<QuizCategoryChips allLabel="الكل" categories={CATEGORIES} onSelect={onSelect} selected="tafsir" />);
    await act(async () => {
      fireEvent.press(view.getByRole('button', { name: 'الحديث' }));
    });
    expect(onSelect).toHaveBeenLastCalledWith('hadith');
    await act(async () => {
      fireEvent.press(view.getByRole('button', { name: 'الكل' }));
    });
    expect(onSelect).toHaveBeenLastCalledWith(null);
  });

  it('marks the selected category', async () => {
    const view = await renderUi(<QuizCategoryChips allLabel="الكل" categories={CATEGORIES} onSelect={() => undefined} selected="hadith" />);
    expect(view.getByLabelText('الحديث', { includeHiddenElements: true }).props.accessibilityState.selected).toBe(true);
  });
});
