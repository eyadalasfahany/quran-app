import { screen } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';

import { CollectionHeader } from './CollectionHeader';

const COLLECTION = {
  slug: 'bukhari',
  number: 1,
  titleAr: '[اسم المجموعة]',
  titleEn: '[Collection name]',
  authorAr: '[اسم المؤلف]',
  authorEn: '[Author name]',
};

function renderHeader(
  props: Partial<Parameters<typeof CollectionHeader>[0]> = {},
  options: { locale?: 'ar' | 'en' } = {},
) {
  return renderUi(
    <CollectionHeader booksCount={42} collection={{ ...COLLECTION, ...props.collection }} soleBook={false} totalHadith={5432} {...props} />,
    options,
  );
}

describe('CollectionHeader', () => {
  it.each(locales)('shows the cover, title, author and counts in %s', async (locale) => {
    await renderHeader({}, { locale });
    expect(screen.getByTestId('collection-header-cover')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: locale === 'ar' ? '[اسم المجموعة]' : '[Collection name]' })).toBeOnTheScreen();
    expect(screen.getByText(locale === 'ar' ? '[اسم المؤلف]' : '[Author name]')).toBeOnTheScreen();
    expect(screen.getByText(locale === 'ar' ? '٥٤٣٢ حديثًا · ٤٢ كتابًا' : '5432 hadith · 42 books')).toBeOnTheScreen();
  });

  it('hides the author note when null', async () => {
    await renderHeader({ collection: { ...COLLECTION, authorAr: null, authorEn: null } });
    expect(screen.queryByText('[اسم المؤلف]')).toBeNull();
  });

  it('reads the single-book counts as «كتاب واحد»', async () => {
    await renderHeader({ soleBook: true, booksCount: 1, totalHadith: 42 });
    expect(screen.getByText(/كتاب واحد/)).toBeOnTheScreen();
  });

  it('shows «مجموعة n» when the title is null in Arabic', async () => {
    await renderHeader({ collection: { ...COLLECTION, titleAr: null } });
    expect(screen.getByRole('header', { name: 'مجموعة ١' })).toBeOnTheScreen();
  });

  it('has no raw colour literal', () => {
    expect(rawColorLiteralsInFeature('src/features/hadith/components/CollectionHeader.tsx')).toEqual([]);
  });
});
