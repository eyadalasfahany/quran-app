import { screen } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';
import type { ZakatResult } from '../data/types';

import { ZakatSummary } from './ZakatSummary';

const result: ZakatResult = {
  currency: 'EGP',
  currencyFallback: false,
  totalAssets: 251042,
  deducted: 12000,
  zakatable: 239042,
  nisab: { basis: 'gold', amount: 537800 },
  reachesNisab: true,
  dueNow: 5976,
  expectedAtHawl: 5976,
  dueLater: [{ input: 'owedInsolvent', amount: 5000, rule: 'owedInsolvent' }],
  excluded: [{ input: 'owedDenied', amount: 2000, rule: 'owedDenied' }],
  unsettled: [],
};

describe('ZakatSummary', () => {
  it('shows the totals and the figure as expected while the year is not confirmed', async () => {
    await renderUi(<ZakatSummary hawlComplete={null} madhhab="hanafi" result={result} />);
    expect(screen.getByText('٢٥١٬٠٤٢ ج.م')).toBeTruthy();
    expect(screen.getByText('−١٢٬٠٠٠ ج.م')).toBeTruthy();
    expect(screen.getByText('٢٣٩٬٠٤٢ ج.م')).toBeTruthy();
    expect(screen.getByText('الزكاة المتوقّعة عند تمام حولك (٢٫٥٪)')).toBeTruthy();
    expect(screen.getByText('هذا الرقم متوقَّع فقط حتى يتمّ الحول القمري على مالك.')).toBeTruthy();
  });

  it('shows the zakat as due now once the year is complete', async () => {
    await renderUi(<ZakatSummary hawlComplete madhhab="hanafi" result={result} />);
    expect(screen.getByText('الزكاة المستحقة الآن (٢٫٥٪)')).toBeTruthy();
    expect(screen.queryByText('هذا الرقم متوقَّع فقط حتى يتمّ الحول القمري على مالك.')).toBeNull();
  });

  it('lists amounts due on receipt, and those with no zakat, with their citations', async () => {
    await renderUi(<ZakatSummary hawlComplete madhhab="hanafi" result={result} />);
    expect(screen.getByText('تُزكّى عند القبض أو البيع')).toBeTruthy();
    expect(screen.getByText('(الزحيلي، ج٣، ص١٨٣٠)')).toBeTruthy();
    expect(screen.getByText('لا زكاة فيها')).toBeTruthy();
  });

  it('lists the amounts the sources do not settle, not added to the zakat', async () => {
    await renderUi(
      <ZakatSummary
        hawlComplete
        madhhab="hanafi"
        result={{ ...result, unsettled: [{ input: 'deductDeferredDebts' as never, amount: 100, rule: 'deductDeferredDebts' }] }}
      />,
    );
    expect(screen.getByText('لا تحسمها المصادر لهذا المذهب')).toBeTruthy();
  });

  it('says when the money is below the nisab', async () => {
    await renderUi(<ZakatSummary hawlComplete madhhab="hanafi" result={{ ...result, reachesNisab: false, dueNow: 0, expectedAtHawl: 0 }} />);
    expect(screen.getByText(/مالك دون النصاب \(٥٣٧٬٨٠٠ ج\.م\)/)).toBeTruthy();
  });

  it('asks for a price when no price is known', async () => {
    await renderUi(<ZakatSummary hawlComplete madhhab="hanafi" result={{ ...result, reachesNisab: null, nisab: null }} />);
    expect(screen.getByText(/يلزم السعر/)).toBeTruthy();
    expect(screen.queryByTestId('zakat-due')).toBeNull();
  });

  it('notes that the zakat year is lunar, and carries the disclaimer', async () => {
    await renderUi(<ZakatSummary hawlComplete madhhab="hanafi" result={result} />);
    expect(screen.getByText(/وحول الزكاة قمري/)).toBeTruthy();
    expect(screen.getByText('هذا تقدير تقريبي، فاسأل أهل العلم عن حالتك الخاصة.')).toBeTruthy();
  });

  it.each(locales)('renders in %s', async (locale) => {
    await renderUi(<ZakatSummary hawlComplete madhhab="egypt" result={result} />, { locale });
    expect(screen.getByTestId('zakat-summary')).toBeTruthy();
  });
});
