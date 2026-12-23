import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import type { ChapterRecord } from '@/features/reader/data/chapters';

import { SearchGroupHeading } from './SearchGroupHeading';

const chapter: ChapterRecord = {
  id: 2,
  nameArabic: 'البقرة',
  nameSimple: 'Al-Baqarah',
  nameEn: 'The Cow',
  revelationPlace: 'madinah',
  revelationOrder: 87,
  versesCount: 286,
  bismillahPre: 1,
  bismillahText: null,
  bismillahImlaei: null,
  pageStart: 2,
  pageEnd: 49,
};

describe('SearchGroupHeading', () => {
  it.each([
    [1, 'الجزء ١ · آية واحدة'],
    [2, 'الجزء ١ · آيتان'],
    [3, 'الجزء ١ · ٣ آيات'],
    [11, 'الجزء ١ · ١١ آية'],
  ])('counts %i ayahs in Arabic plural forms', async (count, text) => {
    const view = await renderUi(<SearchGroupHeading count={count} n={1} place="juz" variant="group" />);

    expect(view.getByRole('header', { name: text })).toBeOnTheScreen();
  });

  it('labels a surah group with its name', async () => {
    const view = await renderUi(<SearchGroupHeading chapter={chapter} count={2} n={2} place="surah" variant="group" />);

    expect(view.getByRole('header', { name: 'سورة البقرة · آيتان' })).toBeOnTheScreen();
  });

  it('gives a number its surah count, in Arabic plural forms', async () => {
    const view = await renderUi(<SearchGroupHeading count={109} n={5} place="ayah" variant="ayahNumber" />);

    expect(view.getByRole('header', { name: 'الآية رقم ٥ · في ١٠٩ سور' })).toBeOnTheScreen();
  });

  it.each([
    ['ar', 'الجزء ١ · آيتان'],
    ['en', 'Juz 1 · 2 ayahs'],
  ] as const)('reads a group heading in %s', async (locale, name) => {
    const view = await renderUi(<SearchGroupHeading count={2} n={1} place="juz" variant="group" />, { locale });

    expect(view.getByRole('header', { name })).toBeOnTheScreen();
  });

  it.each([
    ['ar', 'الآية رقم ٥ · في سورة واحدة'],
    ['en', 'Ayah number 5 · in 1 surah'],
  ] as const)('reads a number heading in %s', async (locale, name) => {
    const view = await renderUi(<SearchGroupHeading count={1} n={5} place="ayah" variant="ayahNumber" />, { locale });

    expect(view.getByRole('header', { name })).toBeOnTheScreen();
  });

  it('uses no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/search/components/SearchGroupHeading.tsx')).toEqual([]);
  });
});
