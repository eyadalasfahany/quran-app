import { fireEvent, screen } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { locales, renderUi } from '../../../../jest/render-ui';

import { MenuMisbahaCard } from './MenuMisbahaCard';

describe('MenuMisbahaCard', () => {
  it('shows the bead ring, the title and the count line', async () => {
    await renderUi(<MenuMisbahaCard onPress={jest.fn()} preview="اليوم · ١٢٠٠ تسبيحة" testID="card" title="المسبحة" />);

    expect(screen.getByTestId('card-ring', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.getByText('المسبحة')).toBeOnTheScreen();
    expect(screen.getByTestId('card-preview')).toHaveTextContent('اليوم · ١٢٠٠ تسبيحة');
  });

  it('labels the card with the count it shows', async () => {
    await renderUi(<MenuMisbahaCard onPress={jest.fn()} preview="اليوم · ٠ تسبيحة" testID="card" title="المسبحة" />);

    expect(screen.getByRole('button', { name: 'المسبحة، اليوم · ٠ تسبيحة' })).toBeOnTheScreen();
  });

  it('calls onPress when pressed', async () => {
    const onPress = jest.fn();
    await renderUi(<MenuMisbahaCard onPress={onPress} preview="p" testID="card" title="t" />);

    await fireEvent.press(screen.getByRole('button'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it.each(locales)('labels the card in %s', async (locale) => {
    await renderUi(<MenuMisbahaCard onPress={jest.fn()} preview="Today 0" testID="card" title="Misbaha" />, { locale });

    const name = locale === 'ar' ? 'Misbaha، Today 0' : 'Misbaha, Today 0';
    expect(screen.getByRole('button', { name })).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/menu/components/MenuMisbahaCard.tsx')).toEqual([]);
  });
});
