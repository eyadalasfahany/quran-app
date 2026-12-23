import { Text } from 'react-native';

import { flatStyle, renderUi } from '../../../../jest/render-ui';

import { HomeGlass } from './HomeGlass';

describe('HomeGlass', () => {
  it('is a square of the given size and radius, with its content on top', async () => {
    const view = await renderUi(
      <HomeGlass radius={22} size={44} testID="glass">
        <Text>بحث</Text>
      </HomeGlass>,
    );

    expect(view.getByText('بحث')).toBeOnTheScreen();
    expect(flatStyle(view.getByTestId('glass').props.style)).toMatchObject({ borderRadius: 22, height: 44, width: 44 });
  });
});
