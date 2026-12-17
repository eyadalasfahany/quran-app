import { act, fireEvent, screen } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';

import { menuMapHeight, MosquesMenuCard } from './MosquesMenuCard';

jest.mock('react-native-maps', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  const MapView = ({ testID }: { testID?: string }) => React.createElement(View, { testID });
  const Polyline = () => null;
  const Marker = () => null;
  return { __esModule: true, Marker, Polyline, default: MapView };
});

describe('MosquesMenuCard', () => {
  it.each(locales)('is a card for the nearby mosques, in %s', async (locale) => {
    const onPress = jest.fn();
    await renderUi(<MosquesMenuCard onPress={onPress} />, { locale });

    expect(screen.getByText(locale === 'ar' ? 'المساجد القريبة' : 'Nearby mosques')).toBeOnTheScreen();
    expect(screen.getByText(locale === 'ar' ? 'موقعك والقبلة على الخريطة' : 'Your position and the qibla on the map')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('menu-card-mosques'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('keeps the phone map ratio on a wider card', () => {
    expect(menuMapHeight(350)).toBe(176);
    expect(menuMapHeight(680)).toBe(342);
    expect(menuMapHeight(0)).toBe(176);
  });

  it('grows the map strip with the card width', async () => {
    await renderUi(<MosquesMenuCard onPress={jest.fn()} />);
    expect(screen.getByTestId('menu-card-mosques-map')).toHaveStyle({ height: 176 });

    await act(async () => {
      fireEvent(screen.getByTestId('menu-card-mosques'), 'layout', {
        nativeEvent: { layout: { height: 400, width: 680, x: 0, y: 0 } },
      });
    });

    expect(screen.getByTestId('menu-card-mosques-map')).toHaveStyle({ height: 342 });
  });
});