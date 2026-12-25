import { flatStyle, locales, renderUi } from '../../../jest/render-ui';
import { rawColorLiterals } from '../../../jest/ui-source';
import { themes } from '@/core/theme';

import { V2ProgressBar } from './V2ProgressBar';

const theme = themes.light;
const hidden = { includeHiddenElements: true };

describe('V2ProgressBar', () => {
  it('draws a cardStroke track, 5 pt high by default, laid out in a row from the start edge', async () => {
    const view = await renderUi(<V2ProgressBar progress={0.5} />);
    const track = flatStyle(view.getByTestId('v2-progress-bar').props.style);

    expect(track).toMatchObject({ backgroundColor: theme.colors.cardStroke, flexDirection: 'row', height: 5 });
  });

  it.each([
    ['ar', 270],
    ['en', 90],
  ] as const)('fills the gold tone bright from the start edge under %s, sized by progress', async (locale, angle) => {
    const view = await renderUi(<V2ProgressBar progress={0.25} />, { locale });
    const fill = flatStyle(view.getByTestId('v2-progress-bar-fill', hidden).props.style);

    expect(fill.width).toBe('25%');
    expect(String(fill.backgroundImage)).toBe(
      `linear-gradient(${angle}deg, ${theme.colors.goldBright}, ${theme.colors.gold})`,
    );
  });

  it('fills the brand tone solid', async () => {
    const view = await renderUi(<V2ProgressBar progress={0.5} tone="brand" />);
    const fill = flatStyle(view.getByTestId('v2-progress-bar-fill', hidden).props.style);

    expect(fill.backgroundColor).toBe(theme.colors.brand);
    expect(fill.backgroundImage).toBeUndefined();
  });

  it('takes a height', async () => {
    const view = await renderUi(<V2ProgressBar height={8} progress={0.5} />);

    expect(flatStyle(view.getByTestId('v2-progress-bar').props.style)).toMatchObject({ borderRadius: 4, height: 8 });
  });

  it.each([
    [-0.4, 0],
    [0.42, 42],
    [1.7, 100],
  ])('clamps progress %s to a value of %i', async (progress, now) => {
    const view = await renderUi(<V2ProgressBar progress={progress} />);

    expect(view.getByTestId('v2-progress-bar').props.accessibilityValue).toEqual({ min: 0, max: 100, now });
  });

  it.each(locales)('is a progressbar under %s', async (locale) => {
    const view = await renderUi(<V2ProgressBar progress={0.5} />, { locale });

    expect(view.getByTestId('v2-progress-bar').props.accessibilityRole).toBe('progressbar');
  });

  it('has no raw colour literals', () => {
    expect(rawColorLiterals('V2ProgressBar.tsx')).toEqual([]);
  });
});
