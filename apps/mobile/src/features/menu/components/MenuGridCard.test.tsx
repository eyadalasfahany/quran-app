import { fireEvent, screen } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { locales, renderUi } from '../../../../jest/render-ui';

import { MenuGridCard } from './MenuGridCard';

describe('MenuGridCard', () => {
  it('shows the title and the preview line', async () => {
    await renderUi(<MenuGridCard onPress={jest.fn()} preview="١٣٧° جنوب شرق" testID="card" title="القبلة" />);

    expect(screen.getByText('القبلة')).toBeOnTheScreen();
    expect(screen.getByTestId('card-preview')).toHaveTextContent('١٣٧° جنوب شرق');
  });

  it('draws no preview line without one', async () => {
    await renderUi(<MenuGridCard onPress={jest.fn()} testID="card" title="القبلة" />);

    expect(screen.queryByTestId('card-preview')).toBeNull();
  });

  it('is one button labelled with its title and preview', async () => {
    await renderUi(<MenuGridCard onPress={jest.fn()} preview="p" testID="card" title="t" />);

    expect(screen.getByRole('button', { name: 't، p' })).toBeOnTheScreen();
  });

  it('calls onPress when pressed', async () => {
    const onPress = jest.fn();
    await renderUi(<MenuGridCard onPress={onPress} testID="card" title="t" />);

    await fireEvent.press(screen.getByRole('button', { name: 't' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it.each(locales)('labels the card in %s', async (locale) => {
    await renderUi(<MenuGridCard onPress={jest.fn()} preview="p" testID="card" title="t" />, { locale });

    expect(screen.getByRole('button', { name: locale === 'ar' ? 't، p' : 't, p' })).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/menu/components/MenuGridCard.tsx')).toEqual([]);
  });
});
