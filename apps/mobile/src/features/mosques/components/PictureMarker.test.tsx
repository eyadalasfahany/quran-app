import { screen } from '@testing-library/react-native';
import { Platform } from 'react-native';

import { renderUi } from '../../../../jest/render-ui';

import { PictureMarker } from './PictureMarker';

jest.mock('react-native-maps', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { __esModule: true, Marker: (props: object) => React.createElement(View, props as never) };
});

const source = require('../assets/marker-mosque.png') as number;

describe('PictureMarker', () => {
  const originalOs = Platform.OS;
  afterEach(() => {
    Platform.OS = originalOs;
  });
  const draw = () => renderUi(<PictureMarker coordinate={{ latitude: 30, longitude: 31 }} size={52} source={source} testID="marker" />);

  it('gives Android the picture itself, never a view it would snapshot before the picture loads', async () => {
    Platform.OS = 'android';
    await draw();
    expect(screen.getByTestId('marker').props.image).toBe(source);
    expect(screen.queryByTestId('marker-picture')).toBeNull();
  });

  it('draws the picture at its size on iOS', async () => {
    Platform.OS = 'ios';
    await draw();
    expect(screen.getByTestId('marker').props.image).toBeUndefined();
    expect(screen.getByTestId('marker-picture')).toHaveStyle({ height: 52, width: 52 });
  });
});
