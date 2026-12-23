import { Text } from 'react-native';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { themes } from '@/core/theme';

import { PlayerControlsCard } from './PlayerControlsCard';

describe('PlayerControlsCard', () => {
  it.each(locales)('draws the glass card frame numbers in %s', async (locale) => {
    const view = await renderUi(
      <PlayerControlsCard testID="controls">
        <Text>child</Text>
      </PlayerControlsCard>,
      { locale, theme: 'dark' },
    );

    expect(flatStyle(view.getByTestId('controls').props.style)).toMatchObject({
      alignSelf: 'stretch',
      borderRadius: 28,
      gap: 14,
      paddingHorizontal: 18,
      paddingTop: 18,
      paddingBottom: 16,
      backgroundColor: themes.dark.colors.playerGlassFill,
      borderColor: themes.dark.colors.playerGlassStroke,
    });
    expect(view.getByText('child')).toBeOnTheScreen();
  });

  it('uses no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/audio/components/PlayerControlsCard.tsx')).toEqual([]);
  });
});