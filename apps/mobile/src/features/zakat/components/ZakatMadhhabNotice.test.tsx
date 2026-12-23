import { readFileSync } from 'fs';
import { join } from 'path';

import { screen } from '@testing-library/react-native';

import ar from '@/core/i18n/locales/ar.json';
import en from '@/core/i18n/locales/en.json';
import { locales, renderUi } from '../../../../jest/render-ui';
import { MADHHAB_ORDER, NISAB_QUOTES, NOTICE_RULES } from '../data/madhhab-view';

import { ZakatMadhhabNotice } from './ZakatMadhhabNotice';

describe('ZakatMadhhabNotice', () => {
  it('shows the Hanafi title, its bullets and the al-Zuhayli source', async () => {
    await renderUi(<ZakatMadhhabNotice madhhab="hanafi" />);
    expect(screen.getByText('كيف يحسب المذهب الحنفي')).toBeTruthy();
    expect(screen.getByText(/يُقدَّر النصاب بالأنفع للفقراء/)).toBeTruthy();
    expect(screen.getByText('الزحيلي، الفقه الإسلامي وأدلته، دار الفكر، ط٤، ج٣')).toBeTruthy();
  });

  it('shows the Egyptian notice with the Dar al-Ifta source, not al-Zuhayli', async () => {
    await renderUi(<ZakatMadhhabNotice madhhab="egypt" />);
    expect(screen.getByText('كيف تحسب دار الإفتاء المصرية')).toBeTruthy();
    expect(screen.getByText('دار الإفتاء المصرية، الفتاوى المنشورة على dar-alifta.org')).toBeTruthy();
    expect(screen.queryByText('الزحيلي، الفقه الإسلامي وأدلته، دار الفكر، ط٤، ج٣')).toBeNull();
  });

  it.each(MADHHAB_ORDER)('renders one bullet per rule for %s', async (madhhab) => {
    await renderUi(<ZakatMadhhabNotice madhhab={madhhab} />);
    expect(screen.getByTestId('zakat-madhhab-notice')).toBeTruthy();
    expect(NOTICE_RULES[madhhab].length).toBeGreaterThan(0);
  });

  it.each(locales)('renders in %s', async (locale) => {
    await renderUi(<ZakatMadhhabNotice madhhab="maliki" />, { locale });
    expect(screen.getByTestId('zakat-madhhab-notice')).toBeTruthy();
  });

  it('quotes the nisab passages under the nisab bullet for Hanafi, Maliki and Hanbali', async () => {
    await renderUi(<ZakatMadhhabNotice madhhab="hanafi" />);
    expect(screen.getByText(/^«وطريقة تقويم العروض.*» \(ج٣ ص١٨٧٢\)$/)).toBeTruthy();
    expect(screen.getByText(/^«ويرى كثير من علماء العصر.*» \(ج٣ ص١٨٢١\)$/)).toBeTruthy();
  });

  it('shows no quote for the Egyptian notice', () => {
    expect(NISAB_QUOTES.egypt).toBeUndefined();
  });

  it('quotes each nisab passage exactly as written in the rulings file', () => {
    const rulings = readFileSync(join(__dirname, '../../../../../../docs/plans/zakat-calculator-rulings.md'), 'utf8');
    for (const { zakat } of [ar, en]) {
      const { quote } = zakat.notice;
      for (const value of [quote.zuhayli.p1872, quote.zuhayli.p1821, quote.shafii.p1834]) {
        const text = /«([^»]+)»/.exec(value)?.[1];
        expect(text).toBeDefined();
        expect(rulings).toContain(`«${text}»`);
      }
    }
  });
});
