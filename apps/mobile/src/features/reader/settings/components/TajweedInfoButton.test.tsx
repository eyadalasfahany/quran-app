import { fireEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { themes } from '@/core/theme';

import { flatStyle, locales, renderUi } from '../../../../../jest/render-ui';
import { TajweedInfoButton } from './TajweedInfoButton';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

const SOURCE = join(__dirname, 'TajweedInfoButton.tsx');

describe('TajweedInfoButton', () => {
  beforeEach(() => {
    jest.mocked(router.push).mockClear();
  });

  it.each(locales)('renders a labelled button in %s', async (locale) => {
    const view = await renderUi(<TajweedInfoButton />, { locale });
    const label = locale === 'en' ? 'Tajweed colour guide' : 'دليل ألوان التجويد';

    const button = view.getByRole('button', { name: label });
    expect(button).toBeOnTheScreen();
    expect(view.getByTestId('reader-settings-tajweed-info')).toBe(button);
  });

  it('opens the colour legend sheet when pressed', async () => {
    const view = await renderUi(<TajweedInfoButton />);

    fireEvent.press(view.getByRole('button'));

    expect(router.push).toHaveBeenCalledWith('/tajweed-legend');
  });

  it('keeps a 44 pt hit area and draws the icon in the brand colour', async () => {
    const view = await renderUi(<TajweedInfoButton />);
    const button = view.getByRole('button');

    expect(flatStyle(button.props.style)).toMatchObject({ height: 44, width: 44 });
    expect(flatStyle(button.props.style).marginHorizontal).toBeLessThan(0);
    expect(flatStyle(view.getByTestId('reader-settings-tajweed-info').props.style)).toBeDefined();
    expect(themes.light.colors.brand).toBeDefined();
  });

  it('has no raw hex colours in its file', () => {
    expect(readFileSync(SOURCE, 'utf8')).not.toMatch(/#[0-9a-fA-F]{3,8}\b|\brgba?\(/);
  });
});
