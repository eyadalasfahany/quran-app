import { locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { KhatmaSectionTitle } from './KhatmaSectionTitle';

describe('KhatmaSectionTitle', () => {
  it('draws the title as a header', async () => {
    const view = await renderUi(<KhatmaSectionTitle title="ورد اليوم" />);

    expect(view.getByRole('header', { name: 'ورد اليوم' })).toBeOnTheScreen();
  });

  it.each(locales)('renders under %s', async (locale) => {
    const view = await renderUi(<KhatmaSectionTitle title="Today" />, { locale });

    expect(view.getByText('Today')).toBeOnTheScreen();
  });

  it('has no raw colour literals', () => {
    expect(featureComponentLiterals('features/khatma/components/KhatmaSectionTitle.tsx')).toEqual([]);
  });
});
