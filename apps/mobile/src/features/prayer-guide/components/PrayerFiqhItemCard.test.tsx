import { screen } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';

import { PrayerFiqhItemCard } from './PrayerFiqhItemCard';

const item = {
  slug: 'fixture-item-1',
  kind: 'note',
  position: 1,
  title: 'FIXTURE item title',
  body: 'FIXTURE body text 1 — not a ruling',
  references: [
    { position: 1, label: 'FIXTURE reference label 1', quote: 'FIXTURE quote text 1 — not a verse' },
  ],
  children: [],
};

describe('PrayerFiqhItemCard', () => {
  it.each(locales)('renders body and references as text only (%s)', async (locale) => {
    await renderUi(<PrayerFiqhItemCard item={item} testID="fiqh-item" />, { locale });
    expect(screen.getByTestId('fiqh-item')).toHaveAccessibleName('FIXTURE item title');
    expect(screen.getByText('FIXTURE reference label 1')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /FIXTURE reference/ })).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('renders the Arabic verse quote in the Quran font, and the English translation in the UI font', async () => {
    await renderUi(<PrayerFiqhItemCard item={item} testID="fiqh-item" />, { locale: 'ar' });
    expect(screen.getByTestId('fiqh-item-references-quran-1')).toHaveTextContent('FIXTURE quote text 1 — not a verse');

    await renderUi(<PrayerFiqhItemCard item={item} testID="fiqh-item" />, { locale: 'en' });
    expect(screen.queryByTestId('fiqh-item-references-quran-1')).toBeNull();
    expect(screen.getByText('FIXTURE quote text 1 — not a verse')).toBeOnTheScreen();
  });

  it('has no raw colour literal', () => {
    expect(rawColorLiteralsInFeature('src/features/prayer-guide/components/PrayerFiqhItemCard.tsx')).toEqual([]);
  });
});