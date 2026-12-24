import { screen } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';

import { ZakatFitrWhenCard } from './ZakatFitrWhenCard';

describe('ZakatFitrWhenCard', () => {
  it('shows the madhhab timing, the common line and the seasonal reminder for Hanafi', async () => {
    await renderUi(<ZakatFitrWhenCard madhhab="hanafi" />);

    expect(screen.getByTestId('zakat-fitr-when')).toBeTruthy();
    expect(screen.getByText(/ص٢٠٤١/)).toBeTruthy();
    expect(screen.getByText(/ص٢٠٤٦–٢٠٤٧/)).toBeTruthy();
    expect(screen.getByTestId('prayer-reminder-zakatFitr')).toBeTruthy();
  });

  it('leaves out the common line for Dar al-Ifta', async () => {
    await renderUi(<ZakatFitrWhenCard madhhab="egypt" />);

    expect(screen.queryByText(/ص٢٠٤٦–٢٠٤٧/)).toBeNull();
    expect(screen.getByText(/فتوى رقم ٨٥٨١/)).toBeTruthy();
  });

  it('reads in English', async () => {
    await renderUi(<ZakatFitrWhenCard madhhab="maliki" />, { locale: 'en' });

    expect(screen.getByTestId('zakat-fitr-when')).toBeTruthy();
    expect(screen.getByTestId('prayer-reminder-zakatFitr')).toBeTruthy();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/zakat/components/ZakatFitrWhenCard.tsx')).toEqual([]);
  });
});
