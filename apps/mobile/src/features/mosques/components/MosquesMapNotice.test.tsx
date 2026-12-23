import { fireEvent, screen } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';

import { MosquesMapNotice } from './MosquesMapNotice';

describe('MosquesMapNotice', () => {
  it.each(locales)('says the map needs a connection in %s', async (locale) => {
    await renderUi(<MosquesMapNotice kind="offline" />, { locale });

    expect(screen.getByRole('header')).toHaveTextContent(locale === 'ar' ? 'بلا اتصال' : 'Offline');
    expect(screen.getByText(locale === 'ar' ? 'تحتاج إلى اتصال لعرض الخريطة.' : 'You need a connection to show the map.')).toBeOnTheScreen();
    expect(screen.queryByTestId('mosques-notice-settings')).toBeNull();
  });

  it.each(locales)('offers Settings when location is refused, in %s', async (locale) => {
    const onOpenSettings = jest.fn();
    await renderUi(<MosquesMapNotice kind="location" onOpenSettings={onOpenSettings} />, { locale });

    expect(screen.getByRole('header')).toHaveTextContent(locale === 'ar' ? 'الموقع مطلوب' : 'Location needed');
    fireEvent.press(screen.getByTestId('mosques-notice-settings'));
    expect(onOpenSettings).toHaveBeenCalledTimes(1);
  });
});
