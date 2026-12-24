import { screen } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';

import { ZakatFitrNotice } from './ZakatFitrNotice';

describe('ZakatFitrNotice', () => {
  it('shows the title, the three bullets and the source line for Hanafi', async () => {
    await renderUi(<ZakatFitrNotice madhhab="hanafi" />);

    expect(screen.getByTestId('zakat-fitr-notice')).toBeTruthy();
    expect(screen.getByText('زكاة الفطر في المذهب الحنفي')).toBeTruthy();
    expect(screen.getAllByText(/^• /)).toHaveLength(3);
    expect(screen.getByText(/الزحيلي/)).toBeTruthy();
  });

  it('cites Dar al-Ifta for the Egyptian option', async () => {
    await renderUi(<ZakatFitrNotice madhhab="egypt" />);

    expect(screen.getByText('زكاة الفطر عند دار الإفتاء المصرية')).toBeTruthy();
    expect(screen.getByText(/dar-alifta\.org/)).toBeTruthy();
    expect(screen.queryByText(/الزحيلي/)).toBeNull();
  });

  it('reads in English', async () => {
    await renderUi(<ZakatFitrNotice madhhab="shafii" />, { locale: 'en' });

    expect(screen.getByTestId('zakat-fitr-notice')).toBeTruthy();
    expect(screen.getByText(/Zuhayli/)).toBeTruthy();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/zakat/components/ZakatFitrNotice.tsx')).toEqual([]);
  });
});
