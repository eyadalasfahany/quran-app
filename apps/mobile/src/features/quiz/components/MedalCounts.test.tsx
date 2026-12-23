import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { MedalCounts } from './MedalCounts';

const counts = { bronze: 5, silver: 3, gold: 2, platinum: 0 };

describe('MedalCounts', () => {
  it('shows the four tier counts in Arabic digits, in tier order', async () => {
    await renderUi(<MedalCounts counts={counts} testID="medals" />);
    expect(screen.getByTestId('medals-bronze')).toBeTruthy();
    expect(screen.getByLabelText('برونزي، ٥')).toBeTruthy();
    expect(screen.getByLabelText('فضي، ٣')).toBeTruthy();
    expect(screen.getByLabelText('ذهبي، ٢')).toBeTruthy();
    expect(screen.getByLabelText('بلاتيني، ٠')).toBeTruthy();
  });

  it('reads the English tier names in the English app', async () => {
    await renderUi(<MedalCounts counts={counts} />, { locale: 'en' });
    expect(screen.getByLabelText('Bronze, 5')).toBeTruthy();
    expect(screen.getByLabelText('Platinum, 0')).toBeTruthy();
  });

  it('uses each tier as its own accessible group (role-free, labelled)', async () => {
    await renderUi(<MedalCounts counts={counts} testID="medals" />);
    expect(screen.getByTestId('medals-gold').props.accessible).toBe(true);
  });
});
