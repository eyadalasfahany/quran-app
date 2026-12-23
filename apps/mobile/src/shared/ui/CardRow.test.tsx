import { Text } from 'react-native';

import { flatStyle, locales, renderUi } from '../../../jest/render-ui';

import { CardRow } from './CardRow';
import { positionOf } from './row-position';

describe('CardRow', () => {
  it.each([
    ['only', 24, 24],
    ['first', 24, 0],
    ['middle', 0, 0],
    ['last', 0, 24],
  ] as const)('a row at «%s» rounds the top by %i and the bottom by %i', async (position, top, bottom) => {
    const view = await renderUi(
      <CardRow position={position} testID="row">
        <Text>content</Text>
      </CardRow>,
    );
    const style = flatStyle(view.getByTestId('row').props.style);
    expect(style).toMatchObject({ borderBottomLeftRadius: bottom, borderBottomRightRadius: bottom, borderTopLeftRadius: top, borderTopRightRadius: top });
    expect(style.borderTopWidth).toBe(top > 0 ? 1 : 0);
    expect(style.borderBottomWidth).toBe(bottom > 0 ? 1 : 0);
  });

  it.each(locales)('draws a divider under a row that asks for one (%s)', async (locale) => {
    const view = await renderUi(
      <CardRow divider position="middle" testID="row">
        <Text>content</Text>
      </CardRow>,
      { locale },
    );
    expect(flatStyle(view.getByTestId('row').props.style).borderBottomWidth).toBe(1);
    expect(view.getByText('content')).toBeTruthy();
  });
});

describe('positionOf', () => {
  it('names each place in a group', () => {
    expect([0, 1, 2].map((index) => positionOf(index, 3))).toEqual(['first', 'middle', 'last']);
    expect(positionOf(0, 1)).toBe('only');
  });
});
