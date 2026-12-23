import { fireEvent } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import type { ChapterRecord } from '@/features/reader/data/chapters';
import type { VerseRecord } from '@/features/reader/data/verses';

import type { PlaceResult } from '../searchQuran';
import { PlaceResultsCard } from './PlaceResultsCard';

const chapter: ChapterRecord = {
  id: 4,
  nameArabic: 'النساء',
  nameSimple: 'An-Nisa',
  nameEn: 'The Women',
  revelationPlace: 'madinah',
  revelationOrder: 92,
  versesCount: 176,
  bismillahPre: 1,
  bismillahText: null,
  bismillahImlaei: null,
  pageStart: 77,
  pageEnd: 106,
};

const verse: VerseRecord = {
  id: 1000,
  verseKey: '4:24',
  chapterId: 4,
  verseNumber: 24,
  juz: 5,
  hizb: 9,
  rubElHizb: 35,
  page: 82,
  sajdah: 'none',
  textUthmani: 'نص تجريبي ١',
  textUthmaniTajweed: null,
  textIndopak: null,
  textImlaei: 'نص تجريبي ١',
  textSearch: 'نص تجريبي ١',
};

const places: PlaceResult[] = [
  { place: 'surah', n: 4, chapter, verse: { ...verse, verseNumber: 1, verseKey: '4:1', page: 77 } },
  { place: 'juz', n: 5, chapter, verse },
  { place: 'rub', n: 35, chapter, verse: { ...verse, id: 1001, verseKey: '4:88', verseNumber: 88, page: 90 } },
];

describe('PlaceResultsCard', () => {
  it('draws one row per place, each with its title and hint', async () => {
    const view = await renderUi(<PlaceResultsCard onPress={jest.fn()} places={places} />);

    expect(view.getByTestId('search-place-surah')).toBeOnTheScreen();
    expect(view.getByTestId('search-place-juz')).toBeOnTheScreen();
    expect(view.getByTestId('search-place-rub')).toBeOnTheScreen();
    expect(view.getByText('سورة النساء')).toBeOnTheScreen();
    expect(view.getByText('صفحة ٧٧')).toBeOnTheScreen();
    expect(view.getByText('الجزء ٥')).toBeOnTheScreen();
    expect(view.getByText('النساء ٢٤ · صفحة ٨٢')).toBeOnTheScreen();
    expect(view.getByText('الربع ٣٥')).toBeOnTheScreen();
  });

  it('calls onPress with the tapped place', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<PlaceResultsCard onPress={onPress} places={places} />);

    fireEvent.press(view.getByTestId('search-place-juz'));

    expect(onPress).toHaveBeenCalledWith(places[1]);
  });

  it('labels each row as a button with its title and hint', async () => {
    const view = await renderUi(<PlaceResultsCard onPress={jest.fn()} places={places} />);

    expect(view.getByRole('button', { name: 'الجزء ٥، النساء ٢٤ · صفحة ٨٢' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'سورة النساء، صفحة ٧٧' })).toBeOnTheScreen();
  });

  it.each(locales)('reads the rows in %s', async (locale) => {
    const view = await renderUi(<PlaceResultsCard onPress={jest.fn()} places={places} />, { locale });

    if (locale === 'en') {
      expect(view.getByText('Juz 5')).toBeOnTheScreen();
      expect(view.getByText('An-Nisa 24 · Page 82')).toBeOnTheScreen();
      expect(view.getByText('Surah An-Nisa')).toBeOnTheScreen();
    } else {
      expect(view.getByText('الجزء ٥')).toBeOnTheScreen();
    }
  });

  it('uses no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/search/components/PlaceResultsCard.tsx')).toEqual([]);
  });
});
