import { act, fireEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { locales, renderUi } from '../../../../../jest/render-ui';
import { resetReaderSettingsStore, useReaderSettings } from '../../settings';
import { TajweedSetting } from './TajweedSetting';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

const SOURCE = join(__dirname, 'TajweedSetting.tsx');

describe('TajweedSetting', () => {
  beforeEach(() => {
    jest.mocked(router.push).mockClear();
    resetReaderSettingsStore();
  });

  it.each(locales)('renders the switch on by default with its title and hint in %s', async (locale) => {
    const view = await renderUi(<TajweedSetting />, { locale });
    const strings =
      locale === 'en'
        ? { hint: 'In Reading and Focus', legend: 'Tajweed colour guide', title: 'Tajweed colours' }
        : { hint: 'في القراءة والتركيز', legend: 'دليل ألوان التجويد', title: 'ألوان التجويد' };

    expect(view.getByText(strings.title)).toBeOnTheScreen();
    expect(view.getByText(strings.hint)).toBeOnTheScreen();
    expect(view.getByRole('button', { name: strings.legend })).toBeOnTheScreen();
    const sw = view.getByRole('switch', { name: `${strings.title}, ${strings.hint}` });
    expect(sw.props.accessibilityState).toEqual({ checked: true });
  });

  it('turns the colours off and on through the reader settings', async () => {
    const view = await renderUi(<TajweedSetting />);

    await act(async () => {
      fireEvent(view.getByRole('switch'), 'valueChange', false);
    });
    expect(useReaderSettings.getState().tajweed).toBe(false);
    expect(view.getByRole('switch').props.accessibilityState).toEqual({ checked: false });

    await act(async () => {
      fireEvent(view.getByRole('switch'), 'valueChange', true);
    });
    expect(useReaderSettings.getState().tajweed).toBe(true);
  });

  it('has the info button beside the title and no link row any more', async () => {
    const view = await renderUi(<TajweedSetting />, { locale: 'en' });

    expect(view.getByRole('button', { name: 'Tajweed colour guide' })).toBeOnTheScreen();
    expect(view.queryByRole('link')).toBeNull();
    expect(view.queryByTestId('reader-settings-tajweed-legend')).toBeNull();
  });

  it('opens the legend sheet from the info button', async () => {
    const view = await renderUi(<TajweedSetting />, { locale: 'en' });

    fireEvent.press(view.getByTestId('reader-settings-tajweed-info'));

    expect(router.push).toHaveBeenCalledWith('/tajweed-legend');
  });

  it('has no raw hex colours in its file', () => {
    expect(readFileSync(SOURCE, 'utf8')).not.toMatch(/#[0-9a-fA-F]{3,8}\b|\brgba?\(/);
  });
});
