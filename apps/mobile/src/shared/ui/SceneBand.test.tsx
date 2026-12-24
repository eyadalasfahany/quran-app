import { flatStyle, renderUi } from '../../../jest/render-ui';
import { rawColorLiterals } from '../../../jest/ui-source';

import { indexCalmScene, indexCalmSceneDark } from './art/index-v2-art';
import { splitIndexScene } from './IndexHero';
import { SCENE_BAND_HEIGHT, SceneBand } from './SceneBand';

// HomeArt draws the SVG through react-native-svg; the test reads which scene it is given from a plain View instead.
jest.mock('@/shared/ui/HomeArt', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    HomeArt: ({ xml, style, testID }: { xml: string; style: unknown; testID?: string }) => (
      <View pointerEvents="none" style={style as never} testID={testID} data-xml={xml} />
    ),
  };
});

const hidden = { includeHiddenElements: true } as const;

describe('SceneBand', () => {
  it('is a decorative band at the top of the page, hidden from screen readers and taking no touches', async () => {
    const view = await renderUi(<SceneBand />);
    const band = view.getByTestId('scene-band', hidden);

    expect(band.props.accessibilityElementsHidden).toBe(true);
    expect(band.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(band.props.pointerEvents).toBe('none');
    expect(flatStyle(band.props.style)).toMatchObject({ height: SCENE_BAND_HEIGHT, overflow: 'hidden', top: 0 });
  });

  it('draws the light backdrop in the light theme', async () => {
    const view = await renderUi(<SceneBand />, { theme: 'light' });

    expect(view.getByTestId('scene-band-backdrop', hidden).props['data-xml']).toBe(splitIndexScene(indexCalmScene).backdrop);
  });

  it('draws the dark backdrop in the dark theme', async () => {
    const view = await renderUi(<SceneBand />, { theme: 'dark' });

    expect(view.getByTestId('scene-band-backdrop', hidden).props['data-xml']).toBe(splitIndexScene(indexCalmSceneDark).backdrop);
  });

  it('pins the 480 pt backdrop to the bottom of the band', async () => {
    const view = await renderUi(<SceneBand />);

    expect(flatStyle(view.getByTestId('scene-band-backdrop', hidden).props.style)).toMatchObject({ bottom: 0, position: 'absolute' });
  });

  it('draws the fade layer over the backdrop', async () => {
    const view = await renderUi(<SceneBand />);

    expect(view.getByTestId('scene-band-fade', hidden)).toBeTruthy();
  });

  it('uses no raw colour values', () => {
    expect(rawColorLiterals('SceneBand.tsx')).toEqual([]);
  });
});
