import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { themes } from '@/core/theme';

import { PlayerReciterTile } from './PlayerReciterTile';

const dark = themes.dark;

describe('PlayerReciterTile', () => {
  it.each(locales)('draws the reciter cover, unselected, with no ring in %s', async (locale) => {
    const view = await renderUi(<PlayerReciterTile selected={false} testID="tile" />, { locale, theme: 'dark' });

    const style = flatStyle(view.getByTestId('tile', { includeHiddenElements: true }).props.style);
    expect(style).toMatchObject({ borderRadius: 13, borderWidth: 0, height: 46, opacity: 1, width: 46 });
    expect(String(style.backgroundImage)).toContain('linear-gradient');
  });

  it('rings the current reciter in the player accent', async () => {
    const view = await renderUi(<PlayerReciterTile selected testID="tile" />, { theme: 'dark' });

    expect(flatStyle(view.getByTestId('tile', { includeHiddenElements: true }).props.style)).toMatchObject({
      borderColor: dark.colors.playerAccent,
      borderWidth: 2,
    });
  });

  it('fades the cover when dimmed', async () => {
    const view = await renderUi(<PlayerReciterTile dimmed selected={false} testID="tile" />, { theme: 'dark' });

    expect(flatStyle(view.getByTestId('tile', { includeHiddenElements: true }).props.style).opacity).toBe(dark.opacity.disabled);
  });

  it('is hidden from accessibility, because the row carries the name', async () => {
    const view = await renderUi(<PlayerReciterTile selected={false} testID="tile" />, { theme: 'dark' });

    expect(view.getByTestId('tile', { includeHiddenElements: true }).props.accessibilityElementsHidden).toBe(true);
    expect(view.queryByRole('button')).toBeNull();
  });

  it('uses no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/audio/components/PlayerReciterTile.tsx')).toEqual([]);
  });
});
