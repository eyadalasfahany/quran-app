import { screen, within } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { useHadithCatalog } from '@/features/hadith/hooks/hooks';
import type { HadithCatalogEntry } from '@/features/hadith/types';
import { KHUFF_POINTS } from '../data/steps';
import { PrayerGuideKhuffList } from './PrayerGuideKhuffList';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/features/hadith/hooks/hooks', () => ({ useHadithCatalog: jest.fn(() => []) }));

describe('PrayerGuideKhuffList', () => {
  beforeEach(() => {
    jest.mocked(useHadithCatalog).mockReturnValue([]);
  });

  it('has its own heading and line, then every condition with its hadith, in Arabic', async () => {
    await renderUi(<PrayerGuideKhuffList />);

    expect(screen.getByRole('header', { name: 'المسح على الخفين' })).toBeOnTheScreen();
    expect(screen.getByText('أو امسح على الخفين بدل غسل القدمين، بيدك المبلولة، بهذه الشروط:')).toBeOnTheScreen();

    for (const point of KHUFF_POINTS) {
      expect(screen.getByTestId(`prayer-guide-khuff-${point.id}`)).toBeOnTheScreen();
    }
    expect(screen.getByText('مدته يوم وليلة للمقيم، وثلاثة أيام بلياليهن للمسافر.')).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: 'افتح الحديث في صحيح البخاري، رقم ٢٠٦' })).toBeOnTheScreen();
  });

  it('records the difference on cloth socks with both hadith, and gives no ruling of its own', async () => {
    await renderUi(<PrayerGuideKhuffList />);

    const socks = within(screen.getByTestId('prayer-guide-khuff-socks'));
    expect(socks.getByText('واختلف العلماء في المسح على الجوارب من غير الجلد.')).toBeOnTheScreen();
    expect(socks.getAllByRole('link')).toHaveLength(2);
  });

  it('offers one download per collection in a row', async () => {
    const entry: HadithCatalogEntry = {
      resourceId: 4, name: null, nameAr: null, authorEn: null, authorAr: null, version: 1, packSizeBytes: 0, installed: false, slug: 'tirmidhi',
    };
    jest.mocked(useHadithCatalog).mockReturnValue([entry]);
    await renderUi(<PrayerGuideKhuffList />);

    expect(within(screen.getByTestId('prayer-guide-khuff-socks')).getAllByRole('button')).toHaveLength(1);
    expect(within(screen.getByTestId('prayer-guide-khuff-janabah')).getAllByRole('button')).toHaveLength(1);
  });

  it('reads in English', async () => {
    await renderUi(<PrayerGuideKhuffList />, { locale: 'en' });

    expect(screen.getByText('The top of the khuff is wiped, not its sole.')).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/prayer-guide/components/PrayerGuideKhuffList.tsx')).toEqual([]);
  });
});
