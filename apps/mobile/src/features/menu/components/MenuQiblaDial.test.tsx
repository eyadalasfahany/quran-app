import { screen } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { locales, renderUi } from '../../../../jest/render-ui';

import { MenuQiblaDial } from './MenuQiblaDial';

describe('MenuQiblaDial', () => {
  it('draws the dial with its north mark and needle, hidden from accessibility', async () => {
    await renderUi(<MenuQiblaDial bearing={137} testID="dial" />);

    expect(screen.getByTestId('dial', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.getByText('ش', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.queryByRole('image')).toBeNull();
    expect(screen.getByTestId('dial-kaaba', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('draws no needle without a bearing', async () => {
    await renderUi(<MenuQiblaDial bearing={null} testID="dial" />);

    expect(screen.getByTestId('dial', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.queryByTestId('dial-kaaba', { includeHiddenElements: true })).toBeNull();
    expect(screen.getByText('ش', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it.each(locales)('renders in %s with that language’s north mark', async (locale) => {
    await renderUi(<MenuQiblaDial bearing={137} testID="dial" />, { locale });

    expect(screen.getByTestId('dial', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.getByText(locale === 'en' ? 'N' : 'ش', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/menu/components/MenuQiblaDial.tsx')).toEqual([]);
  });
});
