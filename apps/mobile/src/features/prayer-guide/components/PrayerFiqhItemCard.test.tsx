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
    expect(screen.getByRole('header', { name: 'FIXTURE item title' })).toBeOnTheScreen();
    expect(screen.getByText('FIXTURE body text 1 — not a ruling')).toBeOnTheScreen();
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

  it('draws a ruling as a card with a start-edge bar, and a plain untitled note without a card', async () => {
    await renderUi(<PrayerFiqhItemCard item={{ ...item, kind: 'rule', references: [] }} testID="rule" />, { locale: 'ar' });
    expect(screen.getByTestId('rule')).toHaveStyle({ borderStartWidth: 3 });

    await renderUi(<PrayerFiqhItemCard item={{ ...item, title: null, references: [] }} testID="plain" />, { locale: 'ar' });
    expect(screen.getByTestId('plain')).not.toHaveStyle({ borderWidth: expect.any(Number) });
    expect(screen.getByText('FIXTURE body text 1 — not a ruling')).toBeOnTheScreen();
  });

  it('nests children under a hairline with their title in the brand tone', async () => {
    const child = { ...item, slug: 'fixture-child', kind: 'case', title: 'FIXTURE case title', references: [] };
    await renderUi(<PrayerFiqhItemCard item={{ ...item, kind: 'rule', children: [child] }} testID="parent" />, {
      locale: 'en',
    });
    expect(screen.getByTestId('parent-fixture-child')).toHaveStyle({ paddingTop: 12 });
    expect(screen.getByRole('header', { name: 'FIXTURE case title' })).toBeOnTheScreen();
  });

  it('shows a body that repeats the title only once', async () => {
    await renderUi(
      <PrayerFiqhItemCard item={{ ...item, body: 'FIXTURE item title', references: [] }} testID="dup" />,
      { locale: 'ar' },
    );
    expect(screen.getAllByText('FIXTURE item title')).toHaveLength(1);
    expect(screen.queryByTestId('dup-body')).toBeNull();
  });

  it('has no raw colour literal', () => {
    expect(rawColorLiteralsInFeature('src/features/prayer-guide/components/PrayerFiqhItemCard.tsx')).toEqual([]);
  });
});