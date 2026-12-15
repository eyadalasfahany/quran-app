import { fireEvent } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';

import { HomeHeroNextPrayer } from './HomeHeroNextPrayer';

// A fixed clock, a location switch, and a next prayer 1 h 2 min 3 s away.
const mockFixedNow = new Date(2026, 11, 14, 12, 0, 0);
const mockPrayer: { coords: { lat: number; lng: number } | null; next: { name: string; time: Date } | null } = {
  coords: null,
  next: null,
};
jest.mock('@/features/salah/hooks', () => ({
  ...jest.requireActual<typeof import('@/features/salah/hooks')>('@/features/salah/hooks'),
  useNow: () => mockFixedNow,
  usePrayerLocation: () => ({ coords: mockPrayer.coords, permissionStatus: 'granted', refresh: jest.fn(), source: 'auto' }),
  useTodayTimes: () => null,
  useNextPrayer: () => mockPrayer.next,
}));

describe('HomeHeroNextPrayer', () => {
  beforeEach(() => {
    mockPrayer.coords = null;
    mockPrayer.next = null;
  });

  it('asks for a location when none is set, and opens Salah from it', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<HomeHeroNextPrayer onPress={onPress} testID="row" />);

    expect(view.getByTestId('row-prompt')).toHaveTextContent('حدّد موقعك لعرض مواقيت الصلاة');
    expect(view.queryByTestId('row-countdown')).toBeNull();
    fireEvent.press(view.getByRole('button', { name: 'الصلاة القادمة, حدّد موقعك لعرض مواقيت الصلاة' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('shows the prayer, its time, the minutes left and a live countdown', async () => {
    mockPrayer.coords = { lat: 30, lng: 31 };
    mockPrayer.next = { name: 'asr', time: new Date(mockFixedNow.getTime() + (3600 + 123) * 1000) };
    const view = await renderUi(<HomeHeroNextPrayer onPress={() => undefined} testID="row" />);

    expect(view.getByTestId('row-name')).toHaveTextContent('العصر');
    expect(view.getByTestId('row-countdown')).toHaveTextContent('٠١:٠٢:٠٣');
    expect(view.getByRole('button', { name: /الصلاة القادمة, العصر, .+, .+/ })).toBeOnTheScreen();
  });

  it('reads the countdown in English digits and text in English', async () => {
    mockPrayer.coords = { lat: 30, lng: 31 };
    mockPrayer.next = { name: 'maghrib', time: new Date(mockFixedNow.getTime() + 5 * 1000) };
    const view = await renderUi(<HomeHeroNextPrayer onPress={() => undefined} testID="row" />, { locale: 'en' });

    expect(view.getByTestId('row-countdown')).toHaveTextContent('00:00:05');
    expect(view.getByTestId('row-name')).toHaveTextContent('Maghrib');
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/home/components/HomeHeroNextPrayer.tsx')).toEqual([]);
  });
});
