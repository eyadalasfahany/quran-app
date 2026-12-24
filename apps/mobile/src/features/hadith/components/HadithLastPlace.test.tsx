import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi, locales } from '../../../../jest/render-ui';
import type { HadithCollection } from '../types';

import { HadithLastPlace } from './HadithLastPlace';

const COLLECTION: HadithCollection = {
  resourceId: -1,
  id: 1,
  slug: 'fixture-multi',
  number: 20,
  titleAr: '[عنوان المجموعة]',
  titleEn: '[Collection title]',
  authorAr: null,
  authorEn: null,
  attributionAr: '',
  attributionEn: '',
  sourceUrl: null,
  totalHadith: 7,
  booksCount: 3,
  soleBookId: null,
};

describe('HadithLastPlace', () => {
  it.each(locales)('shows the cover, title, stopped-at eyebrow and number in %s', async (locale) => {
    await renderUi(<HadithLastPlace collection={COLLECTION} hadithNumber="12" onContinue={jest.fn()} />, { locale });
    expect(screen.getByTestId('hadith-last-place-cover')).toBeOnTheScreen();
    // The cover draws the title too, so the panel's title is one of the matches.
    expect(screen.getAllByText(locale === 'ar' ? '[عنوان المجموعة]' : '[Collection title]').length).toBeGreaterThan(0);
    expect(screen.getByText(locale === 'ar' ? 'توقفت عند' : 'You stopped at')).toBeOnTheScreen();
    expect(screen.getByText(locale === 'ar' ? 'الحديث ١٢' : 'Hadith 12')).toBeOnTheScreen();
  });

  it('shows the display value of a range-free number, Arabic digits and the decimal mark', async () => {
    await renderUi(<HadithLastPlace collection={COLLECTION} hadithNumber="2787.2" onContinue={jest.fn()} />);
    expect(screen.getByText('الحديث ٢٧٨٧٫٢')).toBeOnTheScreen();
  });

  it('calls onContinue from the continue button, labelled for the screen reader', async () => {
    const onContinue = jest.fn();
    await renderUi(<HadithLastPlace collection={COLLECTION} hadithNumber="12" onContinue={onContinue} />);
    fireEvent.press(screen.getByRole('button', { name: 'أكمل القراءة' }));
    expect(onContinue).toHaveBeenCalledTimes(1);
  });
});
