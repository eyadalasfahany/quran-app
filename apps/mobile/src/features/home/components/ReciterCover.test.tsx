import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';

import { ReciterCover } from './ReciterCover';

describe('ReciterCover', () => {
  it.each(locales)('draws the gradient tile at the given size and radius in %s', async (locale) => {
    const view = await renderUi(<ReciterCover radius={13} size={46} testID="cover" />, { locale });

    const style = flatStyle(view.getByTestId('cover', { includeHiddenElements: true }).props.style);
    expect(style).toMatchObject({ borderRadius: 13, height: 46, overflow: 'hidden', width: 46 });
    expect(String(style.backgroundImage)).toContain('linear-gradient');
  });

  it('merges a style for its placement', async () => {
    const view = await renderUi(<ReciterCover radius={8} size={30} style={{ opacity: 0.5 }} testID="cover" />);

    expect(flatStyle(view.getByTestId('cover', { includeHiddenElements: true }).props.style).opacity).toBe(0.5);
  });

  it('is decorative and hidden from accessibility', async () => {
    const view = await renderUi(<ReciterCover radius={16} size={56} testID="cover" />);

    expect(view.getByTestId('cover', { includeHiddenElements: true }).props.accessibilityElementsHidden).toBe(true);
    expect(view.queryByRole('image')).toBeNull();
  });

  it('uses no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/home/components/ReciterCover.tsx')).toEqual([]);
  });
});
