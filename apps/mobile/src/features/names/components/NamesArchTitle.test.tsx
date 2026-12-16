import { locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { NamesArchTitle } from './NamesArchTitle';

describe('NamesArchTitle', () => {
  it('shows the title as a header over the source line', async () => {
    const view = await renderUi(<NamesArchTitle sourceLabel="القائمة: سنن الترمذي، الحديث ٣٥٠٧" title="أسماء الله الحسنى" />);

    expect(view.getByRole('header', { name: 'أسماء الله الحسنى' })).toBeOnTheScreen();
    expect(view.getByText('القائمة: سنن الترمذي، الحديث ٣٥٠٧')).toBeOnTheScreen();
  });

  it.each(locales)('omits the source line when there is none (%s)', async (locale) => {
    const view = await renderUi(<NamesArchTitle title="Title" />, { locale });
    expect(view.queryByText(/القائمة/)).toBeNull();
  });

  it('uses no raw colour values', () => {
    expect(featureComponentLiterals('features/names/components/NamesArchTitle.tsx')).toEqual([]);
  });
});
