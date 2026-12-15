import { screen, within } from '@testing-library/react-native';
import { Text } from 'react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { locales, renderUi } from '../../../../jest/render-ui';

import { MenuGrid } from './MenuGrid';

const items = ['أ', 'ب', 'ج'].map((label) => <Text key={label}>{label}</Text>);

describe('MenuGrid', () => {
  it.each(locales)('keeps the grid rows in %s', async (locale) => {
    await renderUi(<MenuGrid columns={2} testID="grid">{items}</MenuGrid>, { locale });

    expect(screen.getByTestId('grid-row-1')).toBeOnTheScreen();
  });

  it('lays the cards out in rows of two columns', async () => {
    await renderUi(<MenuGrid columns={2} testID="grid">{items}</MenuGrid>);

    expect(within(screen.getByTestId('grid-row-0')).getByText('أ')).toBeOnTheScreen();
    expect(within(screen.getByTestId('grid-row-0')).getByText('ب')).toBeOnTheScreen();
    expect(within(screen.getByTestId('grid-row-1')).getByText('ج')).toBeOnTheScreen();
  });

  it('lays the cards out in rows of three columns where the window is wide', async () => {
    await renderUi(<MenuGrid columns={3} testID="grid">{items}</MenuGrid>);

    expect(within(screen.getByTestId('grid-row-0')).getByText('ج')).toBeOnTheScreen();
    expect(screen.queryByTestId('grid-row-1')).toBeNull();
  });

  it('drops null children, so an absent card leaves no gap', async () => {
    await renderUi(
      <MenuGrid columns={2} testID="grid">
        {null}
        <Text>أ</Text>
        {false}
      </MenuGrid>,
    );

    expect(screen.getByTestId('grid-row-0')).toBeOnTheScreen();
    expect(screen.queryByTestId('grid-row-1')).toBeNull();
  });

  it('draws nothing with no cards', async () => {
    await renderUi(<MenuGrid columns={2} testID="grid">{null}</MenuGrid>);

    expect(screen.queryByTestId('grid')).toBeNull();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/menu/components/MenuGrid.tsx')).toEqual([]);
  });
});
