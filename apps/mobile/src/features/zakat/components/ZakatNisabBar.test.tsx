import { act, fireEvent, screen } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';

import { ZakatNisabBar } from './ZakatNisabBar';

// 21 Dec 2026 11:30 UTC is when the saved price was fetched; the screen is read at 15:00 UTC.
const FETCHED = '2026-12-21T11:30:00Z';
const NOW = new Date('2026-12-21T15:00:00Z');

const base = {
  madhhab: 'hanafi' as const,
  amount: 537800,
  basis: 'gold' as const,
  grams: 85,
  currency: 'EGP',
  currencyFallback: false,
  status: 'fresh' as const,
  fetchedAt: FETCHED,
  offline: false,
  now: NOW,
  onRetry: jest.fn(),
  onOpenCurrency: jest.fn(),
};

describe('ZakatNisabBar', () => {
  it('shows the nisab with its unit and grams', async () => {
    await renderUi(<ZakatNisabBar {...base} />);
    expect(screen.getByTestId('zakat-nisab-amount')).toBeTruthy();
    expect(screen.getByText('٥٣٧٬٨٠٠ ج.م')).toBeTruthy();
    expect(screen.getByText('نصاب الذهب ٨٥ غرامًا')).toBeTruthy();
  });

  it('shows the Egyptian nisab as 85 g of 21-karat gold, not the pure-gram figure', async () => {
    await renderUi(<ZakatNisabBar {...base} madhhab="egypt" grams={74.375} />);
    expect(screen.getByText('٨٥ غرامًا ذهب عيار ٢١')).toBeTruthy();
    expect(screen.queryByText(/نصاب الذهب/)).toBeNull();
  });

  it('shows the currency chip at the top of the card and opens the currency picker from it', async () => {
    const onOpenCurrency = jest.fn();
    await renderUi(<ZakatNisabBar {...base} onOpenCurrency={onOpenCurrency} />);
    await act(async () => { fireEvent.press(screen.getByTestId('zakat-currency')); });
    expect(screen.getByTestId('zakat-currency')).toBeTruthy();
    expect(screen.getByRole('button', { name: /EGP/ })).toBeTruthy();
    expect(onOpenCurrency).toHaveBeenCalled();
  });

  it('shows when the price was last updated, in local time with locale digits', async () => {
    await renderUi(<ZakatNisabBar {...base} />);
    const updated = screen.getByTestId('zakat-nisab-updated');
    expect(updated.props.children).toMatch(/^آخر تحديث للسعر: .*[٠-٩]/);
  });

  it('says roughly when the next sync is due', async () => {
    await renderUi(<ZakatNisabBar {...base} />);
    expect(screen.getByText(/والتحديث القادم بعد نحو/)).toBeTruthy();
  });

  it('notes a price older than 24 hours as possibly out of date', async () => {
    await renderUi(<ZakatNisabBar {...base} fetchedAt="2026-12-20T11:00:00Z" status="stale" />);
    expect(screen.getByText(/قد يكون السعر قديمًا/)).toBeTruthy();
  });

  it('says the saved copy is used offline', async () => {
    await renderUi(<ZakatNisabBar {...base} offline />);
    expect(screen.getByText('تستخدم نسختك المحفوظة على الجهاز، بلا اتصال.')).toBeTruthy();
  });

  it('asks for a price, with a retry, when none was ever fetched', async () => {
    const onRetry = jest.fn();
    await renderUi(<ZakatNisabBar {...base} amount={null} fetchedAt={null} offline onRetry={onRetry} status="none" />);
    expect(screen.getByText('يلزم سعر الذهب والفضة')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'إعادة المحاولة' })); });
    expect(onRetry).toHaveBeenCalled();
  });

  it('notes the USD fallback when the chosen currency has no rate', async () => {
    await renderUi(<ZakatNisabBar {...base} currency="EGP" currencyFallback displayCurrency="USD" />);
    expect(screen.getByText('لا يتوفر سعر ج.م، فالمبالغ بالدولار الأمريكي.')).toBeTruthy();
    expect(screen.getByText('٥٣٧٬٨٠٠ USD')).toBeTruthy();
    expect(screen.getByRole('button', { name: /EGP/ })).toBeTruthy();
  });

  it.each(locales)('renders in %s', async (locale) => {
    await renderUi(<ZakatNisabBar {...base} />, { locale });
    expect(screen.getByTestId('zakat-nisab')).toBeTruthy();
  });
});
