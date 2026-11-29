import { fireEvent, screen, within } from '@testing-library/react-native';
import { router } from 'expo-router';

import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { useHadithCatalog } from '@/features/hadith/hooks/hooks';
import type { HadithCatalogEntry } from '@/features/hadith/types';
import { SUNNAH_RECITATIONS } from '../data/steps';
import { PrayerGuideSunnahList } from './PrayerGuideSunnahList';

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
}));

jest.mock('@/features/hadith/hooks/hooks', () => ({
  useHadithCatalog: jest.fn(() => []),
}));

function entry(slug: string, installed: boolean, resourceId: number): HadithCatalogEntry {
  return { resourceId, name: null, nameAr: null, authorEn: null, authorAr: null, version: 1, packSizeBytes: 0, installed, slug };
}

describe('PrayerGuideSunnahList', () => {
  beforeEach(() => {
    jest.mocked(router.push).mockClear();
    jest.mocked(useHadithCatalog).mockReturnValue([]);
  });

  it('draws a titled card per prayer, in Arabic', async () => {
    await renderUi(<PrayerGuideSunnahList />);

    expect(screen.getAllByRole('header')).toHaveLength(SUNNAH_RECITATIONS.length);
    expect(screen.getByRole('header', { name: 'فجر يوم الجمعة' })).toBeOnTheScreen();
    expect(screen.getByText('سورة السجدة')).toBeOnTheScreen();
    // Two reported sets for Jumu'ah and for Eid, each separated by «أو».
    expect(screen.getAllByText('أو')).toHaveLength(2);
  });

  it('opens a surah at its first verse in the reader', async () => {
    await renderUi(<PrayerGuideSunnahList />);

    await fireEvent.press(screen.getByTestId('prayer-guide-sunnah-maghrib-surah-52'));
    expect(router.push).toHaveBeenLastCalledWith('/read/52:1');
  });

  it("opens the source hadith by the app's number and labels it with the quoted number", async () => {
    await renderUi(<PrayerGuideSunnahList />);

    const link = screen.getByRole('link', { name: 'افتح الحديث في صحيح مسلم، رقم ٨٨٠' });
    await fireEvent.press(link);
    expect(router.push).toHaveBeenLastCalledWith('/hadith/muslim/hadith/2034');
    expect(screen.getByText('صحيح مسلم · ٨٨٠')).toBeOnTheScreen();
  });

  it('reads in English', async () => {
    await renderUi(<PrayerGuideSunnahList />, { locale: 'en' });

    expect(screen.getByRole('header', { name: 'Fajr on Friday' })).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: 'Open the hadith in Sahih al-Bukhari, number 891' })).toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: "Open Surah Al-A'la in the Mushaf" }).length).toBeGreaterThan(0);
  });

  it('shows no download pill for a collection that is installed', async () => {
    jest.mocked(useHadithCatalog).mockReturnValue([entry('bukhari', true, 7), entry('muslim', true, 9)]);
    await renderUi(<PrayerGuideSunnahList />);

    expect(screen.queryAllByRole('button', { name: /حمّل/ })).toHaveLength(0);
  });

  it('shows a download pill under the citation of a collection that is not installed', async () => {
    jest.mocked(useHadithCatalog).mockReturnValue([entry('bukhari', false, 7)]);
    await renderUi(<PrayerGuideSunnahList />);

    const card = within(screen.getByTestId('prayer-guide-sunnah-maghrib'));
    expect(card.getByText('حمّل المجموعة لقراءة الحديث')).toBeOnTheScreen();
    await fireEvent.press(card.getByRole('button', { name: 'حمّل صحيح البخاري لقراءة الحديث' }));
    expect(router.push).toHaveBeenLastCalledWith('/hadith/downloads?resource=7');
  });

  it('shows one download pill per collection per card', async () => {
    // The Eid card cites Muslim twice.
    jest.mocked(useHadithCatalog).mockReturnValue([entry('muslim', false, 3)]);
    await renderUi(<PrayerGuideSunnahList />);

    expect(within(screen.getByTestId('prayer-guide-sunnah-eid')).getAllByRole('button', { name: 'حمّل صحيح مسلم لقراءة الحديث' })).toHaveLength(1);
  });

  it('shows no pill when the collection is not in the catalogue', async () => {
    await renderUi(<PrayerGuideSunnahList />);

    expect(screen.queryAllByRole('button', { name: /حمّل/ })).toHaveLength(0);
  });

  it('labels the download pill in English', async () => {
    jest.mocked(useHadithCatalog).mockReturnValue([entry('bukhari', false, 7)]);
    await renderUi(<PrayerGuideSunnahList />, { locale: 'en' });

    // Sahih al-Bukhari is cited in two cards (Friday fajr and Maghrib), so two pills.
    expect(screen.getAllByRole('button', { name: 'Download Sahih al-Bukhari to read the hadith' })).toHaveLength(2);
    expect(screen.getAllByText('Download the collection to read it').length).toBeGreaterThan(0);
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/prayer-guide/components/PrayerGuideSunnahList.tsx')).toEqual([]);
  });
});
