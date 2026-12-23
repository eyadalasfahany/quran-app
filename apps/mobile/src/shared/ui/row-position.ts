/** Where a row sits in its group's card: the card's top and bottom edges belong to the first and last rows. */
export type RowPosition = 'only' | 'first' | 'middle' | 'last';

export function positionOf(index: number, count: number): RowPosition {
  if (count === 1) {
    return 'only';
  }
  if (index === 0) {
    return 'first';
  }
  return index === count - 1 ? 'last' : 'middle';
}
