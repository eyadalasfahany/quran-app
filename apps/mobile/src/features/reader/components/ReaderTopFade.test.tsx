import { screen } from '@testing-library/react-native';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { themes } from '@/core/theme';

import { ReaderTopFade } from './ReaderTopFade';

const hidden = { includeHiddenElements: true } as const;

describe('ReaderTopFade', () => {
  it.each(locales)('fades the page surface over the given height, solid to 62% (%s)', async (locale) => {
    await renderUi(<ReaderTopFade height={158} />, { locale });
    expect(flatStyle(screen.getByTestId('reader-top-fade', hidden).props.style)).toMatchObject({
      backgroundImage: `linear-gradient(to bottom, ${themes.light.colors.surfacePage} 62%, transparent)`,
      height: 158,
      left: 0,
      right: 0,
      top: 0,
    });
  });

  it.each(['light', 'dark'] as const)('reads the page surface from the theme (%s)', async (theme) => {
    await renderUi(<ReaderTopFade height={100} />, { theme });
    expect(String(flatStyle(screen.getByTestId('reader-top-fade', hidden).props.style).backgroundImage)).toContain(
      themes[theme].colors.surfacePage,
    );
  });

  it('takes a custom testID', async () => {
    await renderUi(<ReaderTopFade height={100} testID="fade" />);
    expect(screen.getByTestId('fade', hidden)).toBeTruthy();
  });

  it('is decorative: hidden from screen readers and never takes a touch', async () => {
    await renderUi(<ReaderTopFade height={100} />);
    const fade = screen.getByTestId('reader-top-fade', hidden);
    expect(fade.props.accessibilityElementsHidden).toBe(true);
    expect(fade.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(fade.props.pointerEvents).toBe('none');
  });

  it('has no raw colour literal', () => {
    expect(rawColorLiteralsInFeature('src/features/reader/components/ReaderTopFade.tsx')).toEqual([]);
  });
});
