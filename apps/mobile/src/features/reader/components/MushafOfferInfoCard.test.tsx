import { readFileSync } from 'fs';
import { join } from 'path';

import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { MushafOfferInfoCard } from './MushafOfferInfoCard';

// Placeholder rows only: the riwayah and size come from the test, not from the catalogue.
const rows = [
  { label: 'صف تجريبي ١', value: 'قيمة ١' },
  { label: 'صف تجريبي ٢', value: 'قيمة ٢' },
];

describe('MushafOfferInfoCard', () => {
  it('renders every label and value', async () => {
    await renderUi(<MushafOfferInfoCard rows={rows} />);
    expect(screen.getByText('صف تجريبي ١')).toBeTruthy();
    expect(screen.getByText('قيمة ١')).toBeTruthy();
    expect(screen.getByText('صف تجريبي ٢')).toBeTruthy();
    expect(screen.getByText('قيمة ٢')).toBeTruthy();
  }, 15000);

  it('reads each row as one label and value', async () => {
    await renderUi(<MushafOfferInfoCard rows={rows} />);
    expect(screen.getByLabelText('صف تجريبي ١: قيمة ١')).toBeTruthy();
  });

  it('renders in English with the same rows', async () => {
    await renderUi(<MushafOfferInfoCard rows={[{ label: 'FIXTURE row 1', value: 'FIXTURE value 1' }]} />, { locale: 'en' });
    expect(screen.getByText('FIXTURE row 1')).toBeTruthy();
    expect(screen.getByText('FIXTURE value 1')).toBeTruthy();
  });

  it('renders an empty card without rows', async () => {
    await renderUi(<MushafOfferInfoCard rows={[]} testID="card" />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('takes its colours from tokens, not raw hex', () => {
    const source = readFileSync(join(__dirname, 'MushafOfferInfoCard.tsx'), 'utf8');
    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
