import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';

import { MuhasabaSummaryCard } from './MuhasabaSummaryCard';

describe('MuhasabaSummaryCard', () => {
  it.each([['ar', 'يوم الجمعة، ٣٤٪، سطر'], ['en', 'يوم الجمعة, 34%, سطر']] as const)('reads as one line in %s', async (locale, label) => {
    const view = await renderUi(<MuhasabaSummaryCard line="سطر" percent={34} title="يوم الجمعة" />, { locale });
    expect(view.getByLabelText(label)).toBeOnTheScreen();
  });

  it('takes its colours from the theme', () => {
    expect(rawColorLiteralsInFeature('src/features/muhasaba/components/MuhasabaSummaryCard.tsx')).toEqual([]);
  });
});
