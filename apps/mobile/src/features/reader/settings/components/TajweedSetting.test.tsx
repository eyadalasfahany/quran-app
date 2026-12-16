import { act, fireEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { themes } from '@/core/theme';

import { flatStyle, locales, renderUi } from '../../../../../jest/render-ui';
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
        ? { hint: 'In Reading and Focus', legend: 'Colour guide', title: 'Tajweed colours' }
        : { hint: 'في القراءة والتركيز', legend: 'دليل الألوان', title: 'ألوان التجويد' };

    expect(view.getByText(strings.title)).toBeOnTheScreen();
    expect(view.getByText(strings.hint)).toBeOnTheScreen();
    expect(view.getByText(strings.legend)).toBeOnTheScreen();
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

  it('opens the legend sheet from the link', async () => {
    const view = await renderUi(<TajweedSetting />, { locale: 'en' });

    fireEvent.press(view.getByRole('link', { name: 'Colour guide' }));

    expect(router.push).toHaveBeenCalledWith('/tajweed-legend');
  });

  it('gives the link a 44 pt touch target in brand colour', async () => {
    const view = await renderUi(<TajweedSetting />, { locale: 'en' });
    const link = view.getByRole('link', { name: 'Colour guide' });

    expect(flatStyle(link.props.style)).toMatchObject({ minHeight: 44 });
    expect(flatStyle(view.getByText('Colour guide').props.style)).toMatchObject({ color: themes.light.colors.brand });
  });

  it('has no raw hex colours in its file', () => {
    expect(readFileSync(SOURCE, 'utf8')).not.toMatch(/#[0-9a-fA-F]{3,8}\b|\brgba?\(/);
  });
});
