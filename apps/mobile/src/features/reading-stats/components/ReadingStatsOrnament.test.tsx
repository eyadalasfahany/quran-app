import { featureComponentLiterals } from '../../../../jest/ui-source';
import { renderUi } from '../../../../jest/render-ui';

import { ReadingStatsOrnament } from './ReadingStatsOrnament';

describe('ReadingStatsOrnament', () => {
  it('renders at the default 64 pt box', async () => {
    const view = await renderUi(<ReadingStatsOrnament />);

    expect(view.getByTestId('reading-stats-ornament')).toHaveProp('width', 64);
    expect(view.getByTestId('reading-stats-ornament')).toHaveProp('height', 64);
  });

  it('takes a size', async () => {
    const view = await renderUi(<ReadingStatsOrnament size={32} testID="small" />);

    expect(view.getByTestId('small')).toHaveProp('width', 32);
  });

  it('is decorative, so it is not announced to screen readers', async () => {
    const view = await renderUi(<ReadingStatsOrnament />);

    expect(view.getByTestId('reading-stats-ornament')).toBeOnTheScreen();
    expect(view.queryByRole('image')).toBeNull();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(featureComponentLiterals('features/reading-stats/components/ReadingStatsOrnament.tsx')).toEqual([]);
  });
});
