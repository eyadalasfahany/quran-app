import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as Location from 'expo-location';
import { AppState, Linking } from 'react-native';

import { locales, renderUi } from '../../../../jest/render-ui';

import { loadNearbyMosques } from '../data/nearby-mosques';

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

const mockPrayerPlace: { source: 'auto' | 'manual'; coords: { lat: number; lng: number } | null } = { coords: null, source: 'auto' };
jest.mock('@/features/salah/hooks', () => ({ usePrayerLocation: () => mockPrayerPlace }));

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), canGoBack: jest.fn(() => true), replace: jest.fn() },
}));

jest.mock('../data/nearby-mosques', () => ({
  loadNearbyMosques: jest.fn(async () => ({ attribution: '', available: false, mosques: [] })),
}));

jest.mock('react-native-maps', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  const MapView = ({ children, testID }: { children?: React.ReactNode; testID?: string }) =>
    React.createElement(View, { testID }, children);
  const Polyline = ({ testID }: { testID?: string }) => React.createElement(View, { testID });
  const Marker = (props: object) => React.createElement(View, props as never);
  return { __esModule: true, Marker, Polyline, default: MapView };
});

describe('MosquesMapScreen', () => {
  beforeEach(() => {
    mockOnline = true;
    Object.assign(mockPrayerPlace, { coords: null, source: 'auto' });
    jest.mocked(Location.getForegroundPermissionsAsync).mockReset();
    jest.mocked(Location.requestForegroundPermissionsAsync).mockReset();
    jest.mocked(Location.getCurrentPositionAsync).mockReset();
    jest.mocked(Location.watchPositionAsync).mockReset().mockResolvedValue({ remove: jest.fn() } as never);
  });

  const allow = () => {
    jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue({ status: Location.PermissionStatus.GRANTED } as never);
    jest.mocked(Location.getCurrentPositionAsync).mockResolvedValue({ coords: { latitude: 30.05, longitude: 31.49 } } as never);
  };

  it('follows the phone only while the map is in view', async () => {
    allow();
    const remove = jest.fn();
    jest.mocked(Location.watchPositionAsync).mockResolvedValue({ remove } as never);

    const { rerender } = await renderUi(<MosquesMapScreen />);
    await screen.findByTestId('mosques-map');
    expect(Location.watchPositionAsync).toHaveBeenCalledTimes(1);

    const moved = jest.mocked(Location.watchPositionAsync).mock.calls[0]![1];
    await act(async () => moved({ coords: { latitude: 30.0501, longitude: 31.49 } } as never));
    expect(screen.getByTestId('mosques-map-reader').props.coordinate).toEqual({ latitude: 30.0501, longitude: 31.49 });

    mockScreenActive = false;
    await rerender(<MosquesMapScreen />);
    expect(remove).toHaveBeenCalledTimes(1);
    mockScreenActive = true;
  });

  it('opens on the last known place when the phone gives no position, and loads its mosques', async () => {
    jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue({ status: Location.PermissionStatus.GRANTED } as never);
    jest.mocked(Location.getCurrentPositionAsync).mockReturnValue(new Promise(() => undefined));
    mockPrayerPlace.coords = { lat: 30.06, lng: 31.49 };
    jest.mocked(loadNearbyMosques).mockClear();

    await renderUi(<MosquesMapScreen />);
    expect(screen.getByTestId('mosques-map-reader').props.coordinate).toEqual({ latitude: 30.06, longitude: 31.49 });
    expect(loadNearbyMosques).toHaveBeenCalledWith({ lat: 30.06, lng: 31.49 });
  });

  it('does not show a city chosen by hand as the reader’s position', async () => {
    jest.mocked(Location.getForegroundPermissionsAsync).mockReturnValue(new Promise(() => undefined));
    Object.assign(mockPrayerPlace, { coords: { lat: 30.06, lng: 31.49 }, source: 'manual' });

    await renderUi(<MosquesMapScreen />);
    expect(screen.getByTestId('mosques-loading')).toBeOnTheScreen();
  });

  it('loads the list again once the reader has moved well away', async () => {
    allow();
    jest.mocked(loadNearbyMosques).mockClear();
    await renderUi(<MosquesMapScreen />);
    await screen.findByTestId('mosques-map');
    const moved = jest.mocked(Location.watchPositionAsync).mock.calls[0]![1];

    await act(async () => moved({ coords: { latitude: 30.0505, longitude: 31.49 } } as never));
    expect(loadNearbyMosques).toHaveBeenCalledTimes(1);
    await act(async () => moved({ coords: { latitude: 30.06, longitude: 31.49 } } as never));
    expect(loadNearbyMosques).toHaveBeenLastCalledWith({ lat: 30.06, lng: 31.49 });
    expect(loadNearbyMosques).toHaveBeenCalledTimes(2);
  });

  describe('coming back to the app', () => {
    let changed: ((state: 'active') => void)[] = [];
    const comeBack = () => act(async () => changed.forEach((listener) => listener('active')));

    beforeEach(() => {
      changed = [];
      jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
        changed.push(listener as never);
        return { remove: jest.fn() } as never;
      });
    });
    afterEach(() => jest.restoreAllMocks());

    it('keeps the map, the mosques and the open sheet, even when the reload fails', async () => {
      allow();
      const mosque = { distanceM: 107, id: '1', lat: 30.0505, lng: 31.49, name: 'مسجد بلال بن رباح' };
      jest.mocked(loadNearbyMosques).mockResolvedValueOnce({ attribution: '', available: true, mosques: [mosque] });
      await renderUi(<MosquesMapScreen />);
      fireEvent.press(await screen.findByTestId('mosques-nearest'));
      expect(await screen.findByTestId('mosques-sheet-header')).toBeOnTheScreen();

      jest.mocked(Location.getCurrentPositionAsync).mockReturnValueOnce(new Promise(() => undefined));
      await comeBack();
      expect(screen.queryByTestId('mosques-loading')).toBeNull();
      expect(screen.getByTestId('mosques-map-pin-1', { includeHiddenElements: true })).toBeOnTheScreen();
      expect(screen.getByTestId('mosques-sheet-header')).toBeOnTheScreen();
    });

    it('does not ask for permission again after a refusal', async () => {
      jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue({ status: Location.PermissionStatus.DENIED } as never);
      jest.mocked(Location.requestForegroundPermissionsAsync).mockResolvedValue({ status: Location.PermissionStatus.DENIED } as never);
      await renderUi(<MosquesMapScreen />);
      await screen.findByText('الموقع مطلوب');

      await comeBack();
      expect(Location.requestForegroundPermissionsAsync).toHaveBeenCalledTimes(1);
    });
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
