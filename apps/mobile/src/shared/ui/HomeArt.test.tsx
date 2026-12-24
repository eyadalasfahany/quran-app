import { flatStyle, renderUi } from '../../../jest/render-ui';
import { mosque } from '@/features/home/art/home-v2-art';

import { HomeArt } from './HomeArt';

describe('HomeArt', () => {
  it('draws the art at its size and hides it from accessibility', async () => {
    const view = await renderUi(<HomeArt height={18} testID="art" width={52} xml={mosque} />);
    const art = view.getByTestId('art', { includeHiddenElements: true });

    expect(flatStyle(art.props.style)).toMatchObject({ height: 18, width: 52 });
    expect(art.props.accessibilityElementsHidden).toBe(true);
    expect(art.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(art.props.pointerEvents).toBe('none');
  });
});
