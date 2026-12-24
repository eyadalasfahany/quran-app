import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';
import { ZakatSummaryRow } from './ZakatSummaryRow';

describe('ZakatSummaryRow', () => {
  it('shows the label and the value', async () => {
    const view = await renderUi(<ZakatSummaryRow label="المجموع" value="١٠٬٠٠٠ ج.م" />);

    expect(view.getByText('المجموع')).toBeOnTheScreen();
    expect(view.getByText('١٠٬٠٠٠ ج.م')).toBeOnTheScreen();
  });

  it('renders in English', async () => {
    const view = await renderUi(<ZakatSummaryRow label="Total" value="10,000 EGP" />, { locale: 'en' });

    expect(view.getByText('Total')).toBeOnTheScreen();
    expect(view.getByText('10,000 EGP')).toBeOnTheScreen();
  });

  it('renders the strong variant with the same text', async () => {
    const view = await renderUi(<ZakatSummaryRow label="Zakatable" strong value="5 EGP" />, { locale: 'en' });

    expect(view.getByText('Zakatable')).toBeOnTheScreen();
    expect(view.getByText('5 EGP')).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/zakat/components/ZakatSummaryRow.tsx')).toEqual([]);
  });
});
