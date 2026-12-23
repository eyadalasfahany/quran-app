import { fireEvent, screen } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { locales, renderUi } from '../../../../jest/render-ui';

import { MenuQiblaCard } from './MenuQiblaCard';

const card = { bearing: 137, preview: '١٣٧° من الشمال الحقيقي', testID: 'card', title: 'القبلة' };

describe('MenuQiblaCard', () => {
  it('shows the dial, the title and the bearing line', async () => {
    await renderUi(<MenuQiblaCard {...card} onPress={jest.fn()} />);

    expect(screen.getByTestId('card-dial', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.getByText('القبلة')).toBeOnTheScreen();
    expect(screen.getByTestId('card-preview')).toHaveTextContent('١٣٧° من الشمال الحقيقي');
  });

  it('is one button labelled with its title and bearing line', async () => {
    await renderUi(<MenuQiblaCard {...card} onPress={jest.fn()} />);

    expect(screen.getByRole('button', { name: 'القبلة، ١٣٧° من الشمال الحقيقي' })).toBeOnTheScreen();
  });

  it('calls onPress when pressed', async () => {
    const onPress = jest.fn();
    await renderUi(<MenuQiblaCard {...card} onPress={onPress} />);

    await fireEvent.press(screen.getByRole('button'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it.each(locales)('labels the card in %s', async (locale) => {
    await renderUi(<MenuQiblaCard bearing={null} onPress={jest.fn()} preview="Bearing" testID="card" title="Qibla" />, { locale });

    const name = locale === 'ar' ? 'Qibla، Bearing' : 'Qibla, Bearing';
    expect(screen.getByRole('button', { name })).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/menu/components/MenuQiblaCard.tsx')).toEqual([]);
    expect(rawColorLiteralsInFeature('src/features/menu/components/MenuQiblaDial.tsx')).toEqual([]);
  });
});
