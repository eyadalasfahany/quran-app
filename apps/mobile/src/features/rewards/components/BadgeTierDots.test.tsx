import { flatStyle, renderUi } from '../../../../jest/render-ui';
import { themes } from '@/core/theme';

import { BadgeTierDots } from './BadgeTierDots';

/** The dots sit in a view hidden from accessibility, so the queries must include hidden elements. */
const HIDDEN = { includeHiddenElements: true } as const;

describe('BadgeTierDots', () => {
  it('fills as many gold dots as the tier level', async () => {
    const screen = await renderUi(<BadgeTierDots testID="dots" tier="gold" />);
    expect(screen.getAllByTestId(/dots-on/, HIDDEN)).toHaveLength(3);
    expect(screen.getAllByTestId(/dots-off/, HIDDEN)).toHaveLength(1);
    const [first] = screen.getAllByTestId('dots-on', HIDDEN);
    expect(flatStyle(first?.props.style).backgroundColor).toBe(themes.light.colors.goldBright);
  });

  it('draws one dot for bronze and four for platinum', async () => {
    const bronze = await renderUi(<BadgeTierDots testID="b" tier="bronze" />);
    expect(bronze.getAllByTestId(/b-on/, HIDDEN)).toHaveLength(1);
    const platinum = await renderUi(<BadgeTierDots testID="p" tier="platinum" />);
    expect(platinum.getAllByTestId(/p-on/, HIDDEN)).toHaveLength(4);
  });

  it('is decorative: hidden from accessibility, with no descendants announced', async () => {
    const screen = await renderUi(<BadgeTierDots tier="bronze" testID="dots" />);
    expect(screen.getByTestId('dots', HIDDEN).props.accessibilityElementsHidden).toBe(true);
  });
});
