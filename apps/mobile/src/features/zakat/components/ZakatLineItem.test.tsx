import { screen } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';
import type { LineItem } from '../data/types';

import { ZakatLineItem } from './ZakatLineItem';

const debt: LineItem = { input: 'owedInsolvent', amount: 5000, rule: 'owedInsolvent' };

describe('ZakatLineItem', () => {
  it('shows the principal, its amount and the rule citation', async () => {
    await renderUi(<ZakatLineItem currency="EGP" item={debt} madhhab="hanafi" />);
    expect(screen.getByText('المدين مُقِرّ لكنه معسر')).toBeTruthy();
    expect(screen.getByText('٥٬٠٠٠ ج.م')).toBeTruthy();
    expect(screen.getByText('(الزحيلي، ج٣، ص١٨٣٠)')).toBeTruthy();
  });

  it('shows a fatwa number for the Egyptian option', async () => {
    await renderUi(<ZakatLineItem currency="EGP" item={{ input: 'debtsDueThisYear', amount: 1, rule: 'debtDeduction' }} madhhab="egypt" />);
    expect(screen.getByText(/فتوى رقم/)).toBeTruthy();
  });

  it('leaves out the amount when it is zero', async () => {
    await renderUi(<ZakatLineItem currency="EGP" item={{ ...debt, amount: 0 }} madhhab="hanafi" />);
    expect(screen.queryByText(/ج\.م/)).toBeNull();
  });

  it.each(locales)('renders in %s', async (locale) => {
    await renderUi(<ZakatLineItem currency="EGP" item={debt} madhhab="hanafi" />, { locale });
    expect(screen.getByTestId('zakat-line-owedInsolvent')).toBeTruthy();
  });
});
