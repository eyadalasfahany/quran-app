import { fireEvent, screen } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';

import { PrayerFiqhEntryCard } from './PrayerFiqhEntryCard';

describe('PrayerFiqhEntryCard', () => {
  it.each(locales)('calls onPress with the entry accessibility label (%s)', async (locale) => {
    const onPress = jest.fn();
    await renderUi(<PrayerFiqhEntryCard onPress={onPress} />, { locale });
    const label = locale === 'ar' ? 'افتح أحكام الصلاة' : 'Open prayer rulings';
    await fireEvent.press(screen.getByRole('button', { name: label }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('has no raw colour literal', () => {
    expect(rawColorLiteralsInFeature('src/features/prayer-guide/components/PrayerFiqhEntryCard.tsx')).toEqual([]);
  });
});