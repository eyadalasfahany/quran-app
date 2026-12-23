import { Text } from 'react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';

import { HomeHeroSection } from './HomeHeroSection';

describe('HomeHeroSection', () => {
  it('renders children in a plain section', async () => {
    const view = await renderUi(
      <HomeHeroSection testID="sec">
        <Text>داخل</Text>
      </HomeHeroSection>,
    );

    expect(view.getByTestId('sec')).toBeOnTheScreen();
    expect(view.getByText('داخل')).toBeOnTheScreen();
  });

  it('draws a glass panel when glass is set', async () => {
    const view = await renderUi(
      <HomeHeroSection glass padded testID="glass">
        <Text>بطاقة</Text>
      </HomeHeroSection>,
    );

    expect(view.getByTestId('glass')).toBeOnTheScreen();
    expect(view.getByText('بطاقة')).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/home/components/HomeHeroSection.tsx')).toEqual([]);
  });
});
