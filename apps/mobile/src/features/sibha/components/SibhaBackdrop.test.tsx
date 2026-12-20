import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { flatStyle, renderUi } from '../../../../jest/render-ui';
import { sibhaCalmScene, sibhaCalmSceneDark } from '../art/sibha-v2-art';

import { SibhaBackdrop } from './SibhaBackdrop';

// HomeArt draws the SVG through react-native-svg; the test reads which scene it is given from a plain View instead.
jest.mock('@/features/home/components/HomeArt', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    HomeArt: ({ xml, style, testID }: { xml: string; style: unknown; testID?: string }) => (
      <View pointerEvents="none" style={style as never} testID={testID} data-xml={xml} />
    ),
  };
});

describe('SibhaBackdrop', () => {
  it('draws the light scene in the light theme', async () => {
    const view = await renderUi(<SibhaBackdrop />, { theme: 'light' });

    expect(view.getByTestId('sibha-backdrop').props['data-xml']).toBe(sibhaCalmScene);
  });

  it('draws the dark scene in the dark theme', async () => {
    const view = await renderUi(<SibhaBackdrop />, { theme: 'dark' });

    expect(view.getByTestId('sibha-backdrop').props['data-xml']).toBe(sibhaCalmSceneDark);
  });

  it('fills the screen, not touchable', async () => {
    const view = await renderUi(<SibhaBackdrop />);

    const backdrop = view.getByTestId('sibha-backdrop');
    expect(backdrop.props.pointerEvents).toBe('none');
    expect(flatStyle(backdrop.props.style)).toMatchObject({ bottom: 0, left: 0, position: 'absolute', right: 0, top: 0 });
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/sibha/components/SibhaBackdrop.tsx')).toEqual([]);
  });
});
