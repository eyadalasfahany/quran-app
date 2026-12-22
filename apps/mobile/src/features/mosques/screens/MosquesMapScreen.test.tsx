import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as Location from 'expo-location';
import { Linking } from 'react-native';

import { locales, renderUi } from '../../../../jest/render-ui';

import { MosquesMapScreen } from './MosquesMapScreen';

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }),
}));

let mockOnline = true;

jest.mock('@/core/network/useOnline', () => ({
  useOnline: () => mockOnline,
}));

let mockScreenActive = true;
jest.mock('@/features/salah/hooks/useScreenActive', () => ({ useScreenActive: () => mockScreenActive }));

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), canGoBack: jest.fn(() => true), replace: jest.fn() },
}));

jest.mock('../data/nearby-mosques', () => ({
  loadNearbyMosques: jest.fn(async () => ({ attribution: '', available: false, mosques: [] })),
}));

jest.mock('react-native-maps', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  const MapView = ({ children, showsUserLocation, testID }: { children?: React.ReactNode; showsUserLocation?: boolean; testID?: string }) =>
    React.createElement(View, { showsUserLocation, testID } as never, children);
  const Polyline = ({ testID }: { testID?: string }) => React.createElement(View, { testID });
  const Marker = ({ testID }: { testID?: string }) => React.createElement(View, { testID });
  return { __esModule: true, Marker, Polyline, default: MapView };
});

describe('MosquesMapScreen', () => {
  beforeEach(() => {
    mockOnline = true;
    jest.mocked(Location.getForegroundPermissionsAsync).mockReset();
    jest.mocked(Location.requestForegroundPermissionsAsync).mockReset();
    jest.mocked(Location.getCurrentPositionAsync).mockReset();
  });

  it('shows the live position only while the map is in view', async () => {
    jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue({ status: Location.PermissionStatus.GRANTED } as never);
    jest.mocked(Location.getCurrentPositionAsync).mockResolvedValue({ coords: { latitude: 30.05, longitude: 31.49 } } as never);

    const { rerender } = await renderUi(<MosquesMapScreen />);
    expect((await screen.findByTestId('mosques-map')).props.showsUserLocation).toBe(true);

    mockScreenActive = false;
    await rerender(<MosquesMapScreen />);
    expect(screen.getByTestId('mosques-map').props.showsUserLocation).toBe(false);
    mockScreenActive = true;
  });

  it.each(locales)('shows the map once the phone has a position, in %s', async (locale) => {
    jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue({ status: Location.PermissionStatus.GRANTED } as never);
    jest.mocked(Location.getCurrentPositionAsync).mockResolvedValue({ coords: { latitude: 30.05, longitude: 31.49 } } as never);

    await renderUi(<MosquesMapScreen />, { locale });

    expect(await screen.findByTestId('mosques-map')).toBeOnTheScreen();
    expect(screen.getByRole('header')).toHaveTextContent(locale === 'ar' ? 'المساجد القريبة' : 'Nearby mosques', { exact: false });
    expect(screen.getByText(locale === 'ar' ? 'موقعك والقبلة على الخريطة' : 'Your position and the qibla on the map')).toBeOnTheScreen();
  });

  it('says so when location is refused and opens Settings', async () => {
    jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue({ status: Location.PermissionStatus.DENIED } as never);
    jest.mocked(Location.requestForegroundPermissionsAsync).mockResolvedValue({ status: Location.PermissionStatus.DENIED } as never);
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();

    await renderUi(<MosquesMapScreen />);

    expect(await screen.findByText('الموقع مطلوب')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('mosques-notice-settings'));
    expect(openSettings).toHaveBeenCalledTimes(1);
  });

  it('does not ask for a position while offline', async () => {
    mockOnline = false;
    await renderUi(<MosquesMapScreen />);

    expect(screen.getByText('بلا اتصال')).toBeOnTheScreen();
    await waitFor(() => {
      expect(Location.getForegroundPermissionsAsync).not.toHaveBeenCalled();
    });
  });
});
