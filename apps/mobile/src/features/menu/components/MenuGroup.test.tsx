import { screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { colors } from '@quran/design-tokens';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';

import { MenuGroup } from './MenuGroup';

describe('MenuGroup', () => {
  it('shows its title as a header, then its content', async () => {
    await renderUi(
      <MenuGroup testID="menu-section-worship" title="العبادة" tone="gold">
        <Text>محتوى</Text>
      </MenuGroup>,
    );

    expect(screen.getByRole('header', { name: 'العبادة' })).toBeOnTheScreen();
    expect(screen.getByTestId('menu-section-worship')).toContainElement(screen.getByText('محتوى'));
  });

  it.each([
    ['gold', 'tileGoldInk'],
    ['green', 'tileGreenInk'],
    ['blue', 'tileBlueInk'],
    ['rose', 'tileRoseInk'],
    ['neutral', 'tileNeutralInk'],
  ] as const)('inks the %s title in its tile ink', async (tone, ink) => {
    await renderUi(
      <MenuGroup testID="group" title="t" tone={tone}>
        <Text>c</Text>
      </MenuGroup>,
    );

    expect(flatStyle(screen.getByRole('header', { name: 't' }).props.style).color).toBe(colors.light[ink]);
  });

  it.each(locales)('renders its title in %s', async (locale) => {
    await renderUi(
      <MenuGroup testID="group" title="title" tone="green">
        <Text>c</Text>
      </MenuGroup>,
      { locale },
    );

    expect(screen.getByRole('header', { name: 'title' })).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/menu/components/MenuGroup.tsx')).toEqual([]);
  });
});
