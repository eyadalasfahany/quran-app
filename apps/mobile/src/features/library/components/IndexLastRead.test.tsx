import { fireEvent } from '@testing-library/react-native';

import { flatStyle, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { themes } from '@/core/theme';

import { IndexLastRead } from './IndexLastRead';

describe('IndexLastRead', () => {
  it.each([
    ['ar', 'توقفت عند', 'الآية ٩٧ من ١١١', 'أكمل القراءة'],
    ['en', 'You stopped at', 'Ayah 97 of 111', 'Continue reading'],
  ] as const)('shows the place in %s', async (locale, stopped, ayahLine, button) => {
    const view = await renderUi(<IndexLastRead ayah={97} onContinue={jest.fn()} surahName="الإسراء" totalAyahs={111} />, { locale });

    expect(view.getByText(stopped)).toBeOnTheScreen();
    expect(view.getByText('الإسراء')).toBeOnTheScreen();
    expect(view.getByText(ayahLine)).toBeOnTheScreen();
    expect(view.getByRole('button', { name: button })).toBeOnTheScreen();
  });

  it('calls onContinue from the button', async () => {
    const onContinue = jest.fn();
    const view = await renderUi(<IndexLastRead ayah={1} onContinue={onContinue} surahName="البقرة" totalAyahs={286} />);

    await fireEvent.press(view.getByTestId('index-last-read-continue'));

    expect(onContinue).toHaveBeenCalledTimes(1);
  });

  it('draws the progress bar', async () => {
    const view = await renderUi(<IndexLastRead ayah={0} onContinue={jest.fn()} surahName="البقرة" totalAyahs={0} />);

    expect(view.getByTestId('index-last-read-progress', { includeHiddenElements: true })).toBeTruthy();
  });

  it.each([
    ['light', themes.light.colors.brandSurface],
    ['dark', themes.dark.colors.goldInk],
  ] as const)('fills «أكمل القراءة» brand in light and gold in dark (%s)', async (theme, fill) => {
    const view = await renderUi(<IndexLastRead ayah={1} onContinue={jest.fn()} surahName="البقرة" totalAyahs={286} />, { theme });

    expect(flatStyle(view.getByTestId('index-last-read-continue').props.style)).toMatchObject({ backgroundColor: fill });
  });

  it('uses no raw colour values', () => {
    expect(featureComponentLiterals('features/library/components/IndexLastRead.tsx')).toEqual([]);
  });
});
