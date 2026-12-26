import { fireEvent, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';

import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { WORSHIP_BOOKS } from '../data/books';

import { WorshipBookCard } from './WorshipBookCard';

const text = WORSHIP_BOOKS.find((book) => book.id === 'tahqiq')!;
const pages = WORSHIP_BOOKS.find((book) => book.id === 'khatwa')!;

afterEach(() => {
  jest.restoreAllMocks();
});

describe('WorshipBookCard', () => {
  it('shows the full title, the author and the copy note of a text booklet', async () => {
    await renderUi(<WorshipBookCard book={text} />);

    expect(screen.getByText(text.title)).toBeOnTheScreen();
    expect(screen.getByText('الشيخ عبدالعزيز بن باز')).toBeOnTheScreen();
    expect(screen.getByText(/النص منقول حرفًا بحرف.*الآيات معروضة/)).toBeOnTheScreen();
  });

  it('shows the page note for a booklet published as pages', async () => {
    await renderUi(<WorshipBookCard book={pages} />);

    expect(screen.getByText('هذه صفحات الكتاب نفسها كما نُشرت في «رسالة الحرمين».')).toBeOnTheScreen();
    expect(screen.queryByText(/الآيات معروضة/)).toBeNull();
  });

  it('has the PDF button and a link to the book\'s page', async () => {
    await renderUi(<WorshipBookCard book={text} />);

    expect(screen.getByRole('link', { name: 'الكتاب الأصلي PDF' })).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: 'صفحة الكتاب في رسالة الحرمين' })).toBeOnTheScreen();
  });

  it('opens the book page when its link is pressed', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const view = await renderUi(<WorshipBookCard book={text} />);

    await fireEvent.press(view.getByRole('link', { name: 'صفحة الكتاب في رسالة الحرمين' }));
    expect(open).toHaveBeenCalledWith(text.page);
  });

  it('catches a failed page open: the card stays and nothing is thrown', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('FIXTURE no browser'));
    const view = await renderUi(<WorshipBookCard book={text} />);

    await fireEvent.press(view.getByRole('link', { name: 'صفحة الكتاب في رسالة الحرمين' }));
    expect(open).toHaveBeenCalledWith(text.page);
    expect(view.getByRole('link', { name: 'صفحة الكتاب في رسالة الحرمين' })).toBeOnTheScreen();
  });

  it('reads its copy in English', async () => {
    await renderUi(<WorshipBookCard book={pages} />, { locale: 'en' });

    expect(screen.getByText('These are the book’s own pages, as published by Risalat al-Haramain.')).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: 'Original book, PDF' })).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/worship-guide/components/WorshipBookCard.tsx')).toEqual([]);
  });
});
