import { fireEvent, screen } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';

import { ZakatFitrFoodCard } from './ZakatFitrFoodCard';

describe('ZakatFitrFoodCard', () => {
  it('offers the wheat choice for Hanafi and shows the wheat note', async () => {
    await renderUi(<ZakatFitrFoodCard food="wheat" madhhab="hanafi" onChange={jest.fn()} />);

    expect(screen.getByTestId('zakat-fitr-food')).toBeTruthy();
    expect(screen.getByTestId('zakat-fitr-food-choice-wheat')).toBeTruthy();
    expect(screen.getByTestId('zakat-fitr-food-choice-other')).toBeTruthy();
    expect(screen.getByText(/١٩٠٠/)).toBeTruthy();
  });

  it('switches Hanafi food and shows the other note', async () => {
    const onChange = jest.fn();
    await renderUi(<ZakatFitrFoodCard food="wheat" madhhab="hanafi" onChange={onChange} />);

    fireEvent.press(screen.getByTestId('zakat-fitr-food-choice-other'));

    expect(onChange).toHaveBeenCalledWith('other');
  });

  it('hides the choice for the other madhhabs', async () => {
    await renderUi(<ZakatFitrFoodCard food="wheat" madhhab="shafii" onChange={jest.fn()} />);

    expect(screen.queryByTestId('zakat-fitr-food-choice-wheat')).toBeNull();
    expect(screen.getByText(/٢٧٥١/)).toBeTruthy();
  });

  it('reads in English', async () => {
    await renderUi(<ZakatFitrFoodCard food="other" madhhab="hanafi" onChange={jest.fn()} />, { locale: 'en' });

    expect(screen.getByTestId('zakat-fitr-food-choice-other')).toBeTruthy();
    expect(screen.getAllByText('Barley, dates or raisins').length).toBeGreaterThan(0);
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/zakat/components/ZakatFitrFoodCard.tsx')).toEqual([]);
  });
});
