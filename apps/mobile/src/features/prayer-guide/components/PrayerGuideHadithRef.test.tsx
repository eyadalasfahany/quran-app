import { fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { useHadithCatalog } from '@/features/hadith/hooks/hooks';
import type { HadithCatalogEntry } from '@/features/hadith/types';
import { PrayerGuideHadithRef } from './PrayerGuideHadithRef';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/features/hadith/hooks/hooks', () => ({ useHadithCatalog: jest.fn(() => []) }));

const MUSLIM_276 = { collection: 'muslim', hadithNumber: '639', cite: '276' } as const;

function entry(installed: boolean): HadithCatalogEntry {
  return { resourceId: 9, name: null, nameAr: null, authorEn: null, authorAr: null, version: 1, packSizeBytes: 0, installed, slug: 'muslim' };
}

describe('PrayerGuideHadithRef', () => {
  beforeEach(() => {
    jest.mocked(router.push).mockClear();
    jest.mocked(useHadithCatalog).mockReturnValue([]);
  });

  it('labels the citation with the quoted number and opens the app number', async () => {
    await renderUi(<PrayerGuideHadithRef hadith={MUSLIM_276} testID="ref" />);

    expect(screen.getByText('صحيح مسلم · ٢٧٦')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('link', { name: 'افتح الحديث في صحيح مسلم، رقم ٢٧٦' }));
    expect(router.push).toHaveBeenLastCalledWith('/hadith/muslim/hadith/639');
  });

  it('offers the download when the collection is not installed', async () => {
    jest.mocked(useHadithCatalog).mockReturnValue([entry(false)]);
    await renderUi(<PrayerGuideHadithRef hadith={MUSLIM_276} testID="ref" />);

    await fireEvent.press(screen.getByRole('button', { name: 'حمّل صحيح مسلم لقراءة الحديث' }));
    expect(router.push).toHaveBeenLastCalledWith('/hadith/downloads?resource=9');
  });

  it('offers no download when installed, or when asked not to', async () => {
    jest.mocked(useHadithCatalog).mockReturnValue([entry(true)]);
    const view = await renderUi(<PrayerGuideHadithRef hadith={MUSLIM_276} testID="ref" />);
    expect(screen.queryByRole('button')).toBeNull();

    jest.mocked(useHadithCatalog).mockReturnValue([entry(false)]);
    view.rerender(<PrayerGuideHadithRef hadith={MUSLIM_276} offerInstall={false} testID="ref" />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('reads in English', async () => {
    await renderUi(<PrayerGuideHadithRef hadith={{ collection: 'tirmidhi', hadithNumber: '96', cite: '96' }} testID="ref" />, {
      locale: 'en',
    });

    expect(screen.getByRole('link', { name: 'Open the hadith in Jami at-Tirmidhi, number 96' })).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/prayer-guide/components/PrayerGuideHadithRef.tsx')).toEqual([]);
  });
});
