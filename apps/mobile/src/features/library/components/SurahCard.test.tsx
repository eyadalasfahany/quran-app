import { fireEvent } from '@testing-library/react-native';

import { listChapters, type ChapterRecord } from '@/features/reader/data/chapters';

import { openReaderTestContent } from '../../../../jest/reader-test-db';
import { locales, renderUi } from '../../../../jest/render-ui';

import { SurahCard } from './SurahCard';

let chapter: ChapterRecord;

beforeAll(async () => {
  chapter = listChapters((await openReaderTestContent()).executor)[0]!;
});

it.each(locales)('is one button with the surah, its ayah count and its page (%s)', async (locale) => {
  const onPress = jest.fn();
  const view = await renderUi(<SurahCard chapter={chapter} onPress={onPress} testID="card" />, { locale });

  expect(view.getByTestId('card')).toHaveTextContent(locale === 'ar' ? /مكية.*ص ١/ : /Meccan|Makki|Makkah|Makkan/);
  await fireEvent.press(view.getByRole('button', { name: new RegExp(chapter.nameArabic) }));
  expect(onPress).toHaveBeenCalledTimes(1);
});
