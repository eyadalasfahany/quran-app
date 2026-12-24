import { screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { press } from '../../../../jest/azkar-ui-fixtures';
import { locales, renderUi } from '../../../../jest/render-ui';

import { MosquesMapCanvas } from './MosquesMapCanvas';

const mockAnimateToRegion = jest.fn();
const mockKeyMissing = jest.fn(() => false);

jest.mock('../data/maps-key', () => ({ isMapsKeyMissing: () => mockKeyMissing() }));

jest.mock('react-native-maps', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  const MapView = ({ ref, ...props }: { ref?: React.Ref<unknown> }) => {
    React.useImperativeHandle(ref, () => ({ animateToRegion: mockAnimateToRegion }));
    return React.createElement(View, props as never);
  };
  const Pass = (props: object) => React.createElement(View, props as never);
  return { __esModule: true, Marker: Pass, Polyline: Pass, default: MapView };
});

const origin = { lat: 30.0585, lng: 31.492 };
const mosque = { distanceM: 107, id: '1', lat: 30.059, lng: 31.492, name: 'مسجد بلال بن رباح' };
const second = { distanceM: 614, id: '2', lat: 30.061, lng: 31.498, name: null };

describe('MosquesMapCanvas', () => {
  beforeEach(() => mockAnimateToRegion.mockClear());

  it.each(locales)('marks the reader and draws the qibla line from there in %s', async (locale) => {
    await renderUi(<MosquesMapCanvas origin={origin} />, { locale });

    const map = screen.getByTestId('mosques-map');
    expect(map.props.mapType).toBe('hybrid');
    expect(map.props.showsUserLocation).toBeUndefined();
    expect(map.props.accessibilityLabel).toBe(locale === 'ar' ? 'خريطة موقعك وخط القبلة' : 'A map of your position and the qibla line');
    const reader = screen.getByTestId('mosques-map-reader');
    expect(reader.props.accessibilityLabel).toBe(locale === 'ar' ? 'موقعك' : 'Your position');
    expect(reader.props.coordinate).toEqual({ latitude: 30.0585, longitude: 31.492 });
    expect(reader.props.anchor).toEqual({ x: 0.5, y: 0.5 });
    const line = screen.getByTestId('mosques-map-qibla').props.coordinates as { latitude: number; longitude: number }[];
    expect(line[0]).toEqual({ latitude: 30.0585, longitude: 31.492 });
    expect(line.at(-1)).toEqual({ latitude: 21.4225, longitude: 39.8262 });
  });

  it('draws each mosque as the bare mark, and the highlighted one larger', async () => {
    await renderUi(<MosquesMapCanvas highlightedId="1" mosques={[mosque, second]} origin={origin} />);

    expect(screen.getByTestId('mosques-map-pin-1').props.anchor).toEqual({ x: 0.5, y: 0.5 });
    expect(screen.getByTestId('mosques-map-pin-2').props.accessibilityLabel).toBe('مسجد');
    const width = (id: string) =>
      Number(StyleSheet.flatten(screen.getByTestId(`mosques-map-pin-${id}-picture`).props.style).width);
    expect(width('1')).toBeGreaterThan(width('2'));
  });

  it('opens the mosque when its mark is pressed', async () => {
    const onSelectMosque = jest.fn();
    await renderUi(<MosquesMapCanvas mosques={[mosque]} onSelectMosque={onSelectMosque} origin={origin} />);

    await press(screen.getByTestId('mosques-map-pin-1'));
    expect(onSelectMosque).toHaveBeenCalledWith(mosque);
  });

  it('keeps the map logo and legal link above the card', async () => {
    await renderUi(<MosquesMapCanvas bottomInset={150} origin={origin} />);
    expect(screen.getByTestId('mosques-map').props.mapPadding).toEqual({ bottom: 150, left: 0, right: 0, top: 0 });
  });

  it('leaves the map out of a dev build that has no Google Maps key', async () => {
    mockKeyMissing.mockReturnValueOnce(true);
    await renderUi(<MosquesMapCanvas origin={origin} />);

    expect(screen.getByTestId('mosques-map-no-key')).toBeTruthy();
    expect(screen.queryByTestId('mosques-map')).toBeNull();
  });

  it('follows the reader to another place, and leaves the map alone on a short walk', async () => {
    const { rerender } = await renderUi(<MosquesMapCanvas origin={origin} />);

    await rerender(<MosquesMapCanvas origin={{ lat: 30.0595, lng: 31.492 }} />);
    expect(mockAnimateToRegion).not.toHaveBeenCalled();

    await rerender(<MosquesMapCanvas origin={{ lat: 31.2, lng: 29.9 }} />);
    expect(mockAnimateToRegion).toHaveBeenCalledWith(expect.objectContaining({ latitude: 31.2, longitude: 29.9 }));
  });
});
