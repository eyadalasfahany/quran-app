import { screen, within } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { PrayerGuideRakahsTable } from './PrayerGuideRakahsTable';

describe('PrayerGuideRakahsTable', () => {
  it('lists each prayer with its rak\'ahs in Arabic digits', async () => {
    await renderUi(<PrayerGuideRakahsTable />);

    expect(screen.getByText('الصلاة')).toBeOnTheScreen();
    expect(screen.getByText('عدد الركعات')).toBeOnTheScreen();
    const fajr = screen.getByTestId('prayer-guide-rakahs-fajr');
    expect(within(fajr).getByText('الفجر')).toBeOnTheScreen();
    expect(within(fajr).getByText('٢')).toBeOnTheScreen();
    expect(within(screen.getByTestId('prayer-guide-rakahs-maghrib')).getByText('٣')).toBeOnTheScreen();
  });

  it('lists the rows in English with Latin digits', async () => {
    await renderUi(<PrayerGuideRakahsTable />, { locale: 'en' });

    expect(screen.getByText('Prayer')).toBeOnTheScreen();
    expect(within(screen.getByTestId('prayer-guide-rakahs-dhuhr')).getByText('Dhuhr')).toBeOnTheScreen();
    expect(within(screen.getByTestId('prayer-guide-rakahs-dhuhr')).getByText('4')).toBeOnTheScreen();
  });

  it('gives each row one label for screen readers', async () => {
    await renderUi(<PrayerGuideRakahsTable />, { locale: 'en' });

    expect(screen.getByLabelText('Isha, 4')).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/prayer-guide/components/PrayerGuideRakahsTable.tsx')).toEqual([]);
  });
});
