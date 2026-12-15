import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';
import { themes } from '@/core/theme';

import { PlayerAyahCard } from './PlayerAyahCard';

describe('PlayerAyahCard', () => {
  it('keeps the ayah as its content, above the ornament', async () => {
    const view = await renderUi(
      <PlayerAyahCard testID="card">
        <></>
      </PlayerAyahCard>,
      { theme: 'dark' },
    );

    expect(view.getByTestId('card')).toBeOnTheScreen();
    expect(view.getByTestId('card-pattern', { includeHiddenElements: true }).props.importantForAccessibility).toBe('no-hide-descendants');
  });

  it('draws the radius 28 card on the player ground in the dark theme', async () => {
    const view = await renderUi(<PlayerAyahCard testID="card"><></></PlayerAyahCard>, { theme: 'dark' });

    expect(view.getByTestId('card').props.style).toMatchObject({ borderRadius: 28, backgroundColor: themes.dark.colors.playerBg });
  });

  it('keeps the page surface in the light theme', async () => {
    const view = await renderUi(<PlayerAyahCard testID="card"><></></PlayerAyahCard>, { theme: 'light' });

    expect(view.getByTestId('card').props.style).toMatchObject({ backgroundColor: themes.light.colors.surfaceRaised });
  });

  it('uses no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/audio/components/PlayerAyahCard.tsx')).toEqual([]);
  });
});
