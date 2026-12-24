import { screen } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';

import { BookHeader } from './BookHeader';

const BOOK = { bookNumber: '3', titleAr: '[عنوان الكتاب]', titleEn: '[Book title]', hadithCount: 789 };
const COLLECTION = { slug: 'bukhari', number: 1, titleAr: '[اسم المجموعة]', titleEn: '[Collection name]' };

describe('BookHeader', () => {
  it.each(locales)('shows the cover, the book title as the heading and the eyebrow in %s', async (locale) => {
    await renderUi(<BookHeader book={BOOK} collection={COLLECTION} />, { locale });
    expect(screen.getByTestId('book-header-cover')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: locale === 'ar' ? '[عنوان الكتاب]' : '[Book title]' })).toBeOnTheScreen();
    expect(screen.getByText(locale === 'ar' ? '[اسم المجموعة] · الكتاب ٣' : '[Collection name] · Book 3')).toBeOnTheScreen();
  });

  it('shows the hadith count as a note', async () => {
    await renderUi(<BookHeader book={BOOK} collection={COLLECTION} />);
    expect(screen.getByText('٧٨٩ حديثًا')).toBeOnTheScreen();
  });

  it('adds the chapter count of a chaptered book', async () => {
    await renderUi(<BookHeader book={BOOK} chaptersCount={53} collection={COLLECTION} />);
    expect(screen.getByText('٧٨٩ حديثًا · ٥٣ بابًا')).toBeOnTheScreen();
  });

  it('shows «كتاب n» when the title is null', async () => {
    await renderUi(<BookHeader book={{ ...BOOK, titleAr: null, titleEn: null }} collection={COLLECTION} />);
    expect(screen.getByRole('header', { name: 'كتاب ٣' })).toBeOnTheScreen();
  });

  it('has no raw colour literal', () => {
    expect(rawColorLiteralsInFeature('src/features/hadith/components/BookHeader.tsx')).toEqual([]);
  });
});
