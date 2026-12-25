import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { AzkarNowChip } from './AzkarNowChip';

describe('AzkarNowChip', () => {
  it('shows «الآن» in Arabic', async () => {
    await renderUi(<AzkarNowChip />);

    expect(screen.getByText('الآن')).toBeOnTheScreen();
    expect(screen.getByTestId('azkar-now-chip')).toBeOnTheScreen();
  });

  it('shows "Now" in English', async () => {
    await renderUi(<AzkarNowChip />, { locale: 'en' });

    expect(screen.getByText('Now')).toBeOnTheScreen();
  });

  it('is not an accessible element of its own, so its text is read with the row', async () => {
    await renderUi(<AzkarNowChip />);

    expect(screen.getByTestId('azkar-now-chip').props.accessible).toBe(false);
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/azkar/components/AzkarNowChip.tsx')).toEqual([]);
  });
});
