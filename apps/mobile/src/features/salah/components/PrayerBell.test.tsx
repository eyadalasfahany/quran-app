import * as Notifications from 'expo-notifications';
import { fireEvent, waitFor } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import { storage, storageKeys } from '@/core/storage/mmkv';

import { PrayerBell } from './PrayerBell';

describe('PrayerBell', () => {
  beforeEach(() => {
    storage.remove(storageKeys.salah.bellFajr);
  });

  it('starts muted and unselected, labelled «تنبيه الفجر»', async () => {
    const view = await renderUi(<PrayerBell prayer="fajr" testID="bell" />);

    const bell = view.getByTestId('bell');
    expect(bell.props.accessibilityLabel).toBe('تنبيه الفجر');
    expect(bell.props.accessibilityState).toMatchObject({ selected: false });
  });

  it('toggles on, persists to MMKV, and marks itself selected', async () => {
    const view = await renderUi(<PrayerBell prayer="fajr" testID="bell" />);

    fireEvent.press(view.getByTestId('bell'));

    await waitFor(() => expect(storage.getBoolean(storageKeys.salah.bellFajr)).toBe(true));
    await waitFor(() => expect(view.getByTestId('bell').props.accessibilityState).toMatchObject({ selected: true }));
  });

  it('toggles back off', async () => {
    storage.set(storageKeys.salah.bellFajr, true);
    const view = await renderUi(<PrayerBell prayer="fajr" testID="bell" />);

    fireEvent.press(view.getByTestId('bell'));

    await waitFor(() => expect(storage.getBoolean(storageKeys.salah.bellFajr)).toBe(false));
  });

  it('refused permission leaves the bell muted and shows the permission dialog', async () => {
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValueOnce({ granted: false } as never);
    jest.mocked(Notifications.requestPermissionsAsync).mockResolvedValueOnce({ granted: false } as never);
    const view = await renderUi(<PrayerBell prayer="fajr" testID="bell" />);

    fireEvent.press(view.getByTestId('bell'));

    await waitFor(() => expect(view.getByText('لا يمكن إرسال التذكيرات')).toBeOnTheScreen());
    expect(storage.getBoolean(storageKeys.salah.bellFajr)).toBeUndefined();
    expect(view.getByTestId('bell').props.accessibilityState).toMatchObject({ selected: false });
  });

  it('labels each prayer in English too', async () => {
    const view = await renderUi(<PrayerBell prayer="maghrib" testID="bell" />, { locale: 'en' });

    expect(view.getByTestId('bell').props.accessibilityLabel).toBe('Maghrib reminder');
  });

  // ADR 0150: a seasonal row has a bell too, named by its row.
  it.each([
    ['lastThird', 'تنبيه الثلث الأخير من الليل', 'Last third of the night reminder'],
    ['taraweeh', 'تنبيه صلاة التراويح', 'Taraweeh reminder'],
    ['zakatFitr', 'تنبيه زكاة الفطر', 'Zakat al-Fitr reminder'],
    ['eid', 'تنبيه صلاة العيد', 'Eid prayer reminder'],
  ] as const)('labels the seasonal bell %s by its row (ADR 0150)', async (bell, ar, en) => {
    const arView = await renderUi(<PrayerBell prayer={bell} testID="bell" />);
    expect(arView.getByTestId('bell').props.accessibilityLabel).toBe(ar);

    const enView = await renderUi(<PrayerBell prayer={bell} testID="bell" />, { locale: 'en' });
    expect(enView.getByTestId('bell').props.accessibilityLabel).toBe(en);
  });
});
