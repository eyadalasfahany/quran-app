import { screen } from '@testing-library/react-native';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { themes } from '@/core/theme';

import { ListSectionHeader } from './ListSectionHeader';

describe('ListSectionHeader', () => {
  it.each(locales)('is a v2 blue group title with the book heading, in Arabic in both languages (%s)', async (locale) => {
    await renderUi(<ListSectionHeader testID="heading" title="[عنوان الباب في الكتاب ١]" />, { locale });
    const heading = screen.getByRole('header');
    expect(heading).toHaveTextContent('[عنوان الباب في الكتاب ١]');
    expect(flatStyle(heading.props.style).color).toBe(themes.light.colors.tileBlueInk);
  });

  it('has no raw colour literal', () => {
    expect(rawColorLiteralsInFeature('src/features/seerah/components/ListSectionHeader.tsx')).toEqual([]);
  });
});
