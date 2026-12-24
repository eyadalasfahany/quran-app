import { flatStyle, renderUi } from '../../../jest/render-ui';
import { rawColorLiterals } from '../../../jest/ui-source';

import { ArchTile } from './ArchTile';
import { archTileColumns, ArchTileGrid } from './ArchTileGrid';

const mockWindowClass = { value: 'compact' as 'compact' | 'medium' | 'expanded' };

jest.mock('@/core/layout/useWindowClass', () => ({
  useWindowClass: () => mockWindowClass.value,
}));

const items = ['أ', 'ب', 'ج', 'د', 'هـ'];
const renderTile = (item: string, mode: 'grid' | 'list') => (
  <ArchTile accessibilityLabel={item} mode={mode} onPress={jest.fn()} testID={`tile-${item}`} title={item} />
);

describe('archTileColumns', () => {
  it.each([
    ['compact', 'grid', 2],
    ['medium', 'grid', 3],
    ['expanded', 'grid', 4],
    ['compact', 'list', 1],
    ['medium', 'list', 1],
    ['expanded', 'list', 2],
  ] as const)('gives %s %s %i columns', (windowClass, mode, columns) => {
    expect(archTileColumns(windowClass, mode)).toBe(columns);
  });
});

describe('ArchTileGrid', () => {
  beforeEach(() => {
    mockWindowClass.value = 'compact';
  });

  it('lays the items out in rows of the window columns', async () => {
    const view = await renderUi(<ArchTileGrid items={items} keyOf={(item) => item} mode="grid" renderItem={(item) => renderTile(item, 'grid')} />);

    expect(view.getByTestId('arch-tile-grid-row-0')).toBeOnTheScreen();
    expect(view.getByTestId('arch-tile-grid-row-2')).toBeOnTheScreen();
    expect(view.queryByTestId('arch-tile-grid-row-3')).toBeNull();
    expect(view.getByTestId('tile-هـ')).toBeOnTheScreen();
  });

  it('uses four columns on an expanded window', async () => {
    mockWindowClass.value = 'expanded';
    const view = await renderUi(<ArchTileGrid items={items} keyOf={(item) => item} mode="grid" renderItem={(item) => renderTile(item, 'grid')} />);

    expect(view.queryByTestId('arch-tile-grid-row-1')).toBeOnTheScreen();
    expect(view.queryByTestId('arch-tile-grid-row-2')).toBeNull();
  });

  it('gives every cell an equal share of its row, with a gap of 10', async () => {
    const view = await renderUi(<ArchTileGrid items={items} keyOf={(item) => item} mode="grid" renderItem={(item) => renderTile(item, 'grid')} />);
    const row = view.getByTestId('arch-tile-grid-row-0');

    expect(flatStyle(row.props.style)).toMatchObject({ flexDirection: 'row', gap: 10 });
    expect(flatStyle(view.getByTestId('arch-tile-grid').props.style)).toMatchObject({ gap: 10 });
  });

  it('renders each item with its index', async () => {
    const seen: number[] = [];
    await renderUi(
      <ArchTileGrid
        items={items}
        keyOf={(item) => item}
        mode="list"
        renderItem={(item, index) => {
          seen.push(index);
          return renderTile(item, 'list');
        }}
      />,
    );

    expect(seen).toEqual([0, 1, 2, 3, 4]);
  });

  it('keeps a single column in list mode on a compact window', async () => {
    const view = await renderUi(<ArchTileGrid items={items} keyOf={(item) => item} mode="list" renderItem={(item) => renderTile(item, 'list')} />);

    expect(view.queryByTestId('arch-tile-grid-row-4')).toBeOnTheScreen();
  });

  it('uses no raw colour values', () => {
    expect(rawColorLiterals('ArchTileGrid.tsx')).toEqual([]);
  });

  it('keeps a fixed number of columns and gap when given (the 99 Names)', async () => {
    mockWindowClass.value = 'expanded';
    const view = await renderUi(
      <ArchTileGrid columns={2} gap={12} items={items} keyOf={(item) => item} mode="grid" renderItem={(item) => renderTile(item, 'grid')} />,
    );

    expect(view.getByTestId('arch-tile-grid-row-2')).toBeOnTheScreen();
    expect(flatStyle(view.getByTestId('arch-tile-grid').props.style).gap).toBe(12);
    expect(flatStyle(view.getByTestId('arch-tile-grid-row-0').props.style).gap).toBe(12);
  });
});
