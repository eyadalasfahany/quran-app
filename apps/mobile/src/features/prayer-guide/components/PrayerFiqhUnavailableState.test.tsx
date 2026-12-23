import { screen } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';

import { PrayerFiqhUnavailableState } from './PrayerFiqhUnavailableState';

describe('PrayerFiqhUnavailableState', () => {
  it.each(locales)('shows unavailable copy (%s)', async (locale) => {
    await renderUi(<PrayerFiqhUnavailableState />, { locale });
    expect(screen.getByTestId('prayer-fiqh-unavailable')).toBeOnTheScreen();
  });
});