import { fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { PrayerGuideSurahRow } from './PrayerGuideSurahRow';

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
}));

describe('PrayerGuideSurahRow', () => {
  beforeEach(() => {
    jest.mocked(router.push).mockClear();
  });

  it('names the surah in Arabic and is a button', async () => {
    await renderUi(<PrayerGuideSurahRow surah={1} />);

    expect(screen.getByRole('button', { name: 'افتح سورة الفاتحة في المصحف' })).toBeOnTheScreen();
    expect(screen.getByText('سورة الفاتحة')).toBeOnTheScreen();
  });

  it('opens the surah at its first verse in the reader', async () => {
    await renderUi(<PrayerGuideSurahRow surah={112} />);

    await fireEvent.press(screen.getByRole('button', { name: 'افتح سورة الإخلاص في المصحف' }));
    expect(router.push).toHaveBeenLastCalledWith('/read/112:1');
  });

  it('names the surah in English', async () => {
    await renderUi(<PrayerGuideSurahRow surah={1} />, { locale: 'en' });

    expect(screen.getByRole('button', { name: 'Open Surah Al-Fatihah in the Mushaf' })).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/prayer-guide/components/PrayerGuideSurahRow.tsx')).toEqual([]);
  });
});
