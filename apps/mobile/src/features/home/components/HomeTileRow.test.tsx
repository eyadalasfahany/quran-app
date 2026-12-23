import { fireEvent } from '@testing-library/react-native';

import { flatStyle, renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';

import { HomeTileRow, homeTileColumns, type HomeTileItem } from './HomeTileRow';

const list = { ios: 'list.bullet', android: 'format_list_bulleted' } as const;
const bookmark = { ios: 'bookmark', android: 'bookmark' } as const;
const tiles = (count: number): HomeTileItem[] =>
  Array.from({ length: count }, (_, index) => ({
    icon: index % 2 === 0 ? list : bookmark,
    key: `tile-${index}`,
    label: `الوسم ${index}`,
    onPress: () => undefined,
    subtitle: `فرعي ${index}`,
  }));

describe('HomeTileRow', () => {
  it('lays out two columns on a phone and three on a wide window', () => {
    expect(homeTileColumns('compact')).toBe(2);
    expect(homeTileColumns('medium')).toBe(3);
    expect(homeTileColumns('expanded')).toBe(3);
  });

  it('shows every tile in order, with its subtitle', async () => {
    const view = await renderUi(<HomeTileRow tiles={tiles(3)} />);

    expect(view.getByText('الوسم 0')).toBeOnTheScreen();
    expect(view.getByText('فرعي 2')).toBeOnTheScreen();
    expect(view.getByTestId('home-tiles-tile-1')).toBeOnTheScreen();
  });

  it('stretches each row so paired tiles share the same height', async () => {
    const view = await renderUi(<HomeTileRow tiles={tiles(2)} />);
    const grid = view.getByTestId('home-tiles');
    const row = grid.children[0] as { props: { style?: unknown } };

    expect(flatStyle(row.props.style)).toMatchObject({ alignItems: 'stretch', flexDirection: 'row' });
  });

  it('presses a tile through its own handler', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<HomeTileRow tiles={[{ ...tiles(1)[0]!, onPress }]} />);

    fireEvent.press(view.getByRole('button', { name: 'الوسم 0، فرعي 0' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/home/components/HomeTileRow.tsx')).toEqual([]);
  });
});
