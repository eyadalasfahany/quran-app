import { screen } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';
import { computeFitr } from '../data/fitr';

import { ZakatFitrSummary } from './ZakatFitrSummary';

describe('ZakatFitrSummary', () => {
  it('shows the people, the amount per person and the total in kilograms for Hanafi wheat', async () => {
    const result = computeFitr({ madhhab: 'hanafi', people: 4, food: 'wheat', valuePerPerson: 0 });
    await renderUi(
      <ZakatFitrSummary currency="EGP" food="wheat" madhhab="hanafi" people={4} result={result} />,
    );

    expect(screen.getByTestId('zakat-fitr-summary')).toBeTruthy();
    expect(screen.getByText('٤')).toBeTruthy();
    expect(screen.getByText('١٫٩ كغ حنطة')).toBeTruthy();
    expect(screen.getByText('٧٫٦ كغ حنطة')).toBeTruthy();
  });

  it('shows the money total only when the madhhab allows it', async () => {
    const result = computeFitr({ madhhab: 'hanafi', people: 2, food: 'other', valuePerPerson: 50 });
    await renderUi(<ZakatFitrSummary currency="EGP" food="other" madhhab="hanafi" people={2} result={result} />);

    expect(screen.getByText('١٠٠ ج.م')).toBeTruthy();
  });

  it('hides the money row for Shafi\'i', async () => {
    const result = computeFitr({ madhhab: 'shafii', people: 1, food: 'wheat', valuePerPerson: 50 });
    await renderUi(<ZakatFitrSummary currency="EGP" food="wheat" madhhab="shafii" people={1} result={result} />, {
      locale: 'en',
    });

    expect(screen.getByText('2.75 kg of the local staple')).toBeTruthy();
    expect(screen.queryByText(/EGP/)).toBeNull();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/zakat/components/ZakatFitrSummary.tsx')).toEqual([]);
  });
});
