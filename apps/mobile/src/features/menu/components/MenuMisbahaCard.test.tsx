import { fireEvent, screen } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { locales, renderUi } from '../../../../jest/render-ui';

import { MenuMisbahaCard } from './MenuMisbahaCard';

describe('MenuMisbahaCard', () => {
  it('shows the bead ring, the title and the count line', async () => {
    await renderUi(
      <MenuMisbahaCard
        count={21}
        onPress={jest.fn()}
        preview="اليوم · ١٢٠٠ تسبيحة"
        target={33}
        testID="card"
        title="المسبحة"
      />,
    );

    expect(screen.getByTestId('card-ring', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.getByTestId('card-ring-count', { includeHiddenElements: true })).toHaveTextContent('٢١');
    expect(screen.getByText('المسبحة')).toBeOnTheScreen();
    expect(screen.getByTestId('card-preview')).toHaveTextContent('اليوم · ١٢٠٠ تسبيحة');
  });

  it('labels the card with the title, the count and the preview', async () => {
    await renderUi(
      <MenuMisbahaCard
        count={21}
        onPress={jest.fn()}
        preview="اليوم · ٠ تسبيحة"
        target={33}
        testID="card"
        title="المسبحة"
      />,
    );

    expect(
      screen.getByRole('button', {
        name: 'المسبحة، ٢١ من ٣٣، اليوم · ٠ تسبيحة',
      }),
    ).toBeOnTheScreen();
  });

  it('labels the count alone when there is no target', async () => {
    await renderUi(<MenuMisbahaCard count={7} onPress={jest.fn()} preview="p" target={null} testID="card" title="t" />);

    expect(screen.getByRole('button', { name: 't، ٧، p' })).toBeOnTheScreen();
  });

  it('calls onPress when pressed', async () => {
    const onPress = jest.fn();
    await renderUi(<MenuMisbahaCard count={0} onPress={onPress} preview="p" target={33} testID="card" title="t" />);

    await fireEvent.press(screen.getByRole('button'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it.each(locales)('labels the card in %s', async (locale) => {
    await renderUi(
      <MenuMisbahaCard count={0} onPress={jest.fn()} preview="Today 0" target={33} testID="card" title="Misbaha" />,
      { locale },
    );

    const name = locale === 'ar' ? 'Misbaha، ٠ من ٣٣، Today 0' : 'Misbaha, 0 of 33, Today 0';
    expect(screen.getByRole('button', { name })).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/menu/components/MenuMisbahaCard.tsx')).toEqual([]);
  });
});
