import { fireEvent } from '@testing-library/react-native';

import { flatStyle, renderUi } from '../../../../jest/render-ui';
import { fixtureBadge } from '../screens/__fixtures__/view-fixtures';

import { BadgeGridRow } from './BadgeGridRow';

const cells = [
  fixtureBadge('surah.1', 'surah', 'earned'),
  fixtureBadge('surah.2', 'surah', 'locked'),
  fixtureBadge('surah:3', 'surah', 'locked'),
];

describe('BadgeGridRow', () => {
  it('renders one cell per badge, each with its own press', async () => {
    const onOpen = jest.fn();
    const screen = await renderUi(<BadgeGridRow cells={cells} columns={3} onOpen={onOpen} position="only" />);
    expect(screen.getAllByTestId(/^badge-cell-/)).toHaveLength(3);
    fireEvent.press(screen.getByTestId('badge-cell-surah:3'));
    expect(onOpen).toHaveBeenCalledWith('surah:3');
  });

  it('pads a short row with empty slots, so the cells keep their width', async () => {
    const screen = await renderUi(<BadgeGridRow cells={cells.slice(0, 1)} columns={3} onOpen={jest.fn()} position="only" />);
    expect(screen.queryAllByTestId('badge-cell-surah.2')).toHaveLength(0);
    expect(screen.getAllByTestId(/^badge-cell-/)).toHaveLength(1);
  });

  it.each([
    ['only', { top: true, bottom: true }],
    ['first', { top: true, bottom: false }],
    ['middle', { top: false, bottom: false }],
    ['last', { top: false, bottom: true }],
  ] as const)('draws the card edges for a %s row', async (position, edges) => {
    const screen = await renderUi(<BadgeGridRow cells={cells} columns={3} onOpen={jest.fn()} position={position} />);
    const [row] = screen.getAllByTestId('badge-grid-row');
    const style = flatStyle(row?.props.style);
    expect(Number(style.borderTopWidth ?? 0) > 0).toBe(edges.top);
    expect(Number(style.borderBottomWidth ?? 0) > 0).toBe(edges.bottom);
    expect(style.borderLeftWidth).toBe(1);
    expect(style.borderRightWidth).toBe(1);
    expect(Number(style.borderTopLeftRadius ?? 0) > 0).toBe(edges.top);
    expect(Number(style.borderBottomLeftRadius ?? 0) > 0).toBe(edges.bottom);
  });
});
