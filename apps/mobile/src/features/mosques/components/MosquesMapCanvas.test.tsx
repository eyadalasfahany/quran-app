import { screen } from '@testing-library/react-native';

import { press } from '../../../../jest/azkar-ui-fixtures';
import { locales, renderUi } from '../../../../jest/render-ui';

import { MosquesMapCanvas } from './MosquesMapCanvas';

jest.mock('react-native-maps', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  const MapView = ({
    children,
    testID,
    accessibilityLabel,
    mapType,
    showsUserLocation,
  }: {
    children?: React.ReactNode;
    testID?: string;
    accessibilityLabel?: string;
    mapType?: string;
    showsUserLocation?: boolean;
  }) => React.createElement(View, { accessibilityLabel, mapType, showsUserLocation, testID } as never, children);
  const Polyline = ({ coordinates, testID }: { coordinates: unknown; testID?: string }) =>
    React.createElement(View, { coordinates, testID } as never);
  const Marker = ({
    children,
    testID,
    pinColor,
    onPress,
  }: {
    children?: React.ReactNode;
    testID?: string;
    pinColor?: string;
    onPress?: () => void;
  }) => React.createElement(View, { onPress, pinColor, testID } as never, children);
  return { __esModule: true, Marker, Polyline, default: MapView };
});

describe('MosquesMapCanvas', () => {
  it.each(locales)('shows the reader and a qibla line in %s', async (locale) => {
    await renderUi(<MosquesMapCanvas live origin={{ lat: 30.0585, lng: 31.492 }} />, { locale });

    const map = screen.getByTestId('mosques-map');
    expect(map.props.mapType).toBe('hybrid');
    expect(map.props.showsUserLocation).toBe(true);
    expect(map.props.accessibilityLabel).toBe(locale === 'ar' ? 'خريطة موقعك وخط القبلة' : 'A map of your position and the qibla line');
    const line = screen.getByTestId('mosques-map-qibla').props.coordinates as { latitude: number; longitude: number }[];
    expect(line).toHaveLength(2);
    expect(line[0]).toEqual({ latitude: 30.0585, longitude: 31.492 });
    expect(line[1]).toEqual({ latitude: 21.4225, longitude: 39.8262 });
  });

  it('leaves the live position off unless it is asked for', async () => {
    await renderUi(<MosquesMapCanvas origin={{ lat: 30.0585, lng: 31.492 }} />);
    expect(screen.getByTestId('mosques-map').props.showsUserLocation).toBe(false);
  });

  it('marks a mosque with the mosque glyph', async () => {
    const mosque = { distanceM: 107, id: '1', lat: 30.059, lng: 31.492, name: 'مسجد بلال بن رباح' };
    await renderUi(<MosquesMapCanvas mosques={[mosque]} origin={{ lat: 30.0585, lng: 31.492 }} />);

    const pin = screen.getByTestId('mosques-map-pin-1');
    expect(pin.props.pinColor).toBe('#1f4d40');
    expect(screen.getByTestId('mosques-map-pin-1-mark').props.style).toEqual({ height: 60, width: 48 });
  });

  it('opens the mosque when its pin is pressed', async () => {
    const mosque = { distanceM: 107, id: '1', lat: 30.059, lng: 31.492, name: 'مسجد بلال بن رباح' };
    const onSelectMosque = jest.fn();
    await renderUi(<MosquesMapCanvas mosques={[mosque]} onSelectMosque={onSelectMosque} origin={{ lat: 30.0585, lng: 31.492 }} />);

    await press(screen.getByTestId('mosques-map-pin-1'));
    expect(onSelectMosque).toHaveBeenCalledWith(mosque);
  });
});
