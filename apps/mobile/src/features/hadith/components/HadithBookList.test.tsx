import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import { press } from '../../../../jest/azkar-ui-fixtures';
import { bookFixture } from '../../../../jest/hadith-ui-fixtures';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';

import { HadithBookList } from './HadithBookList';

const TEST_ID = 'hadith-book-list';
const ROW_1 = `${TEST_ID}-item-1`;
const ROW_2 = `${TEST_ID}-item-2`;

describe('HadithBookList', () => {
  it('renders one tile per book in the grid, in order', async () => {
    const books = [bookFixture({ id: 1 }), bookFixture({ id: 2, bookNumber: '2' })];
    await renderUi(<HadithBookList books={books} mode="grid" onOpen={jest.fn()} />);
    expect(screen.getByTestId(ROW_1)).toBeOnTheScreen();
    expect(screen.getByTestId(ROW_2)).toBeOnTheScreen();
  });

  it('renders one row per book in the list', async () => {
    const books = [bookFixture({ id: 1 }), bookFixture({ id: 2, bookNumber: '2' })];
    await renderUi(<HadithBookList books={books} mode="list" onOpen={jest.fn()} />);
    expect(screen.getByTestId(`${TEST_ID}-row-1`)).toBeOnTheScreen();
    expect(screen.getByTestId(ROW_2)).toBeOnTheScreen();
  });

  it('calls onOpen with the book', async () => {
    const onOpen = jest.fn();
    const book = bookFixture({ id: 1 });
    await renderUi(<HadithBookList books={[book]} mode="grid" onOpen={onOpen} />);
    await press(screen.getByTestId(`${ROW_1}-body`));
    expect(onOpen).toHaveBeenCalledWith(book);
  });

  it('shows «كتاب n» for an untitled book in Arabic', async () => {
    await renderUi(<HadithBookList books={[bookFixture({ id: 1, bookNumber: '2', titleAr: null, titleEn: null })]} mode="grid" onOpen={jest.fn()} />);
    expect(screen.getByText('كتاب ٢')).toBeOnTheScreen();
  });

  it('has no raw colour literal', () => {
    expect(rawColorLiteralsInFeature('src/features/hadith/components/HadithBookList.tsx')).toEqual([]);
  });
});
