import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { WORSHIP_BOOKS } from '../data/books';

import { WorshipBookRow } from './WorshipBookRow';

const text = WORSHIP_BOOKS.find((book) => book.id === 'tahqiq')!;
const pages = WORSHIP_BOOKS.find((book) => book.id === 'khatwa')!;

describe('WorshipBookRow', () => {
  it('shows the title, author and kind of a text booklet', async () => {
    await renderUi(<WorshipBookRow book={text} onPress={jest.fn()} />);

    expect(screen.getByText('التحقيق والإيضاح')).toBeOnTheScreen();
    expect(screen.getByText('الشيخ عبدالعزيز بن باز')).toBeOnTheScreen();
    expect(screen.getByText('نص كامل')).toBeOnTheScreen();
  });

  it('shows the page-pictures kind for a booklet published as pages', async () => {
    await renderUi(<WorshipBookRow book={pages} onPress={jest.fn()} />);

    expect(screen.getByText('صفحات مصوّرة')).toBeOnTheScreen();
  });

  it('is one button labelled with the title, author and kind', async () => {
    await renderUi(<WorshipBookRow book={text} onPress={jest.fn()} />);

    expect(screen.getByRole('button', { name: 'التحقيق والإيضاح، الشيخ عبدالعزيز بن باز، نص كامل' })).toBeOnTheScreen();
  });

  it('calls onPress when pressed', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<WorshipBookRow book={text} onPress={onPress} />);

    await fireEvent.press(view.getByRole('button'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('reads its labels in English under the English locale', async () => {
    await renderUi(<WorshipBookRow book={pages} onPress={jest.fn()} />, { locale: 'en' });

    expect(screen.getByRole('button', { name: /Page pictures, in Arabic/ })).toBeOnTheScreen();
    expect(screen.getByText('Guidance and Counselling Department')).toBeOnTheScreen();
  });

  it('draws its cover from the booklet', async () => {
    await renderUi(<WorshipBookRow book={text} onPress={jest.fn()} />);

    expect(screen.getByTestId('worship-book-row-cover')).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/worship-guide/components/WorshipBookRow.tsx')).toEqual([]);
  });
});
