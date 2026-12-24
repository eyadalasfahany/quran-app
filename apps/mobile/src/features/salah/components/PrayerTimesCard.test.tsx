import { Text } from 'react-native';

import { locales, renderUi } from '../../../../jest/render-ui';

import { PrayerTimesCard } from './PrayerTimesCard';

describe('PrayerTimesCard', () => {
  it.each(locales)('shows the section title and wraps children (%s)', async (locale) => {
    const view = await renderUi(
      <PrayerTimesCard>
        <Text>row</Text>
      </PrayerTimesCard>,
      { locale },
    );

    expect(view.getByText(locale === 'ar' ? 'مواقيت اليوم' : "Today's times")).toBeTruthy();
    expect(view.getByTestId('salah-times-card')).toBeTruthy();
    expect(view.getByText('row')).toBeTruthy();
  });

  it('takes its own title and an optional note under the group (ADR 0144)', async () => {
    const view = await renderUi(
      <PrayerTimesCard note="ملاحظة" testID="salah-seasonal" title="قيام الليل">
        <Text>row</Text>
      </PrayerTimesCard>,
    );

    expect(view.getByText('قيام الليل')).toBeTruthy();
    expect(view.getByTestId('salah-seasonal-note')).toHaveTextContent('ملاحظة');
  });

  it('shows no note element when none is given', async () => {
    const view = await renderUi(
      <PrayerTimesCard>
        <Text>row</Text>
      </PrayerTimesCard>,
    );

    expect(view.queryByTestId('salah-times-note')).toBeNull();
  });
});
