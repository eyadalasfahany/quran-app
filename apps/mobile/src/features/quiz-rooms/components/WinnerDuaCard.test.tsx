import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { WinnerDuaCard } from './WinnerDuaCard';

// A marked placeholder, not Quran text: the real ayah is passed in by the screen from the app's content.
const PLACEHOLDER = 'نص تجريبي ١ — ليس آية';

describe('WinnerDuaCard', () => {
  it('draws the ayah it is given, with its title, and reference, whole and between the ayah brackets', async () => {
    await renderUi(
      <WinnerDuaCard ayah={PLACEHOLDER} reference="طه · ١١٤" testID="dua" title="دعاء" />,
    );
    expect(screen.getByText('دعاء')).toBeTruthy();
    expect(screen.getByText(`﴿${PLACEHOLDER}﴾`)).toBeTruthy();
    expect(screen.getByText('طه · ١١٤')).toBeTruthy();
  });

  it('shows the same card in English', async () => {
    await renderUi(<WinnerDuaCard ayah={PLACEHOLDER} reference="Ta-Ha · 114" title="Dua" />, { locale: 'en' });
    expect(screen.getByText('Dua')).toBeTruthy();
  });
});
