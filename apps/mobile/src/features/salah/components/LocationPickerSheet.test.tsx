import { fireEvent, waitFor, within } from '@testing-library/react-native';
import type { ComponentProps } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { locales, renderUi } from '../../../../jest/render-ui';

import { LocationPickerSheet } from './LocationPickerSheet';

const INSETS = { top: 0, right: 0, bottom: 0, left: 0 };

function sheet(props: Partial<ComponentProps<typeof LocationPickerSheet>> = {}) {
  return (
    <SafeAreaProvider initialMetrics={{ frame: { height: 844, width: 390, x: 0, y: 0 }, insets: INSETS }}>
      <LocationPickerSheet {...BASE} {...props} />
    </SafeAreaProvider>
  );
}

const BASE = {
  visible: true,
  source: 'auto' as const,
  onClose: () => undefined,
  onSelectAuto: () => undefined,
  onSelectCity: () => undefined,
};

// The decorative icons (the selected check) are hidden from accessibility; the rows carry the state.
const HIDDEN = { includeHiddenElements: true } as const;

describe('LocationPickerSheet', () => {
  it.each(locales)('renders the auto row and the search field when visible (%s)', async (locale) => {
    const view = await renderUi(sheet(), { locale });

    expect(view.getByTestId('salah-location-sheet-auto')).toBeTruthy();
    expect(view.getByTestId('salah-location-sheet-search')).toBeTruthy();
    expect(view.getByTestId('salah-location-sheet-auto-check', HIDDEN)).toBeTruthy();
  });

  it('switches to automatic on the auto row', async () => {
    const onSelectAuto = jest.fn();
    const view = await renderUi(sheet({ onSelectAuto, source: 'manual' }));

    await fireEvent.press(view.getByTestId('salah-location-sheet-auto'));

    expect(onSelectAuto).toHaveBeenCalledTimes(1);
    expect(view.queryByTestId('salah-location-sheet-auto-check', HIDDEN)).toBeNull();
  });

  it('filters the gazetteer and reports the picked city', async () => {
    const onSelectCity = jest.fn();
    const view = await renderUi(sheet({ onSelectCity }));

    await fireEvent.changeText(view.getByTestId('salah-location-sheet-search-input'), 'مكة');

    const row = view.getByTestId('salah-location-sheet-city-makkah');
    expect(view.getByText('مكة المكرمة')).toBeTruthy();

    await fireEvent.press(row);
    expect(onSelectCity).toHaveBeenCalledWith(expect.objectContaining({ id: 'makkah', lat: 21.4225, lng: 39.8262 }));
  });

  it('marks the stored manual city and names its country', async () => {
    const view = await renderUi(sheet({ cityId: 'makkah', source: 'manual' }));

    await fireEvent.changeText(view.getByTestId('salah-location-sheet-search-input'), 'مكة');

    expect(view.getByTestId('salah-location-sheet-city-makkah-check', HIDDEN)).toBeTruthy();
    expect(view.getByText('السعودية')).toBeTruthy();
  });

  it('says when nothing matches', async () => {
    const view = await renderUi(sheet());

    await fireEvent.changeText(view.getByTestId('salah-location-sheet-search-input'), 'zzz');

    expect(view.getByTestId('salah-location-sheet-empty')).toHaveTextContent('لا نتائج مطابقة');
  });

  it('shows the denial note only when permission was denied', async () => {
    const view = await renderUi(sheet({ permissionDenied: true }));
    expect(view.getByTestId('salah-location-sheet-denied')).toBeTruthy();

    await view.rerender(sheet());
    expect(view.queryByTestId('salah-location-sheet-denied')).toBeNull();
  });

  it('slides away from the backdrop', async () => {
    const onClose = jest.fn();
    const view = await renderUi(sheet({ onClose }));

    await fireEvent.press(view.getByTestId('sheet-backdrop', HIDDEN));

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('slides away from the header button', async () => {
    const onClose = jest.fn();
    const view = await renderUi(sheet({ onClose }));

    await fireEvent.press(view.getByLabelText('إغلاق'));

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('keeps the search field above the scrolling cities', async () => {
    const view = await renderUi(sheet());

    const body = view.getByTestId('salah-location-sheet-body');
    expect(within(body).getByTestId('salah-location-sheet-results')).toBeTruthy();
    expect(within(body).queryByTestId('salah-location-sheet-search')).toBeNull();
  });
});
