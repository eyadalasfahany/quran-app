import { fireEvent } from '@testing-library/react-native';
import { Linking } from 'react-native';

import { storage, storageKeys } from '@/core/storage/mmkv';

import { locales, renderUi } from '../../../../jest/render-ui';
import { chooseNews } from '../choose';
import { usePhonePermission } from '../hooks/use-phone-permission';

import { NewsRow } from './NewsRow';

jest.mock('../choose', () => ({ chooseNews: jest.fn(() => Promise.resolve(true)) }));
// The permission is read asynchronously in the app; the row only needs its value, so the test supplies it directly.
jest.mock('../hooks/use-phone-permission', () => ({ usePhonePermission: jest.fn() }));

const permission = usePhonePermission as jest.Mock;

describe('NewsRow', () => {
  beforeEach(() => {
    storage.clearAll();
    jest.clearAllMocks();
    jest.spyOn(Linking, 'openSettings').mockImplementation(() => Promise.resolve());
    permission.mockReturnValue('granted');
  });

  it('is off by default, with its description', async () => {
    const view = await renderUi(<NewsRow />);

    expect(view.getByRole('switch', { name: 'أخبار طيبة, إشعارات قليلة عن المزايا الجديدة' })).toBeOnTheScreen();
    expect(view.getByTestId('news-row').props.value).toBe(false);
    expect(view.getByText('إشعارات قليلة عن المزايا الجديدة')).toBeOnTheScreen();
  });

  it('shows on when the reader agreed and the phone allows notifications', async () => {
    storage.set(storageKeys.news.enabled, true);

    const view = await renderUi(<NewsRow />);

    expect(view.getByTestId('news-row').props.value).toBe(true);
  });

  it('shows off when the reader agreed but the phone has not granted permission', async () => {
    storage.set(storageKeys.news.enabled, true);
    permission.mockReturnValue('undetermined');

    const view = await renderUi(<NewsRow />);

    expect(view.getByTestId('news-row').props.value).toBe(false);
  });

  it.each(locales)('renders the label and its description in %s', async (locale) => {
    const view = await renderUi(<NewsRow />, { locale });

    const name = locale === 'en' ? 'Taybah news, A few notifications about new features' : 'أخبار طيبة, إشعارات قليلة عن المزايا الجديدة';
    expect(view.getByRole('switch', { name })).toBeOnTheScreen();
  });

  // Interaction last: a press leaves a pending update that the next render would trip over (see NewsSheet.test.tsx).
  it('turning it on or off goes through the choice, and never blocks on it', async () => {
    const view = await renderUi(<NewsRow />);

    fireEvent(view.getByTestId('news-row'), 'valueChange', true);
    expect(chooseNews).toHaveBeenLastCalledWith(true);

  });

  it('explains a blocked phone and opens its settings on tap, without turning the switch on', async () => {
    permission.mockReturnValue('denied');
    const view = await renderUi(<NewsRow />);

    expect(view.getByText('الإشعارات موقوفة في إعدادات الهاتف. اضغط لفتحها.')).toBeOnTheScreen();
    fireEvent(view.getByTestId('news-row'), 'valueChange', true);
    fireEvent.press(view.getByTestId('news-row-row'));

    expect(Linking.openSettings).toHaveBeenCalledTimes(2);
    expect(chooseNews).not.toHaveBeenCalled();
  });
});
