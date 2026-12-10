import { hizbPlace, isLastOfRub, rubEndKind } from './page-place';

describe('hizbPlace', () => {
  it.each([
    [1, { hizb: 1, quarter: 1 }],
    [4, { hizb: 1, quarter: 4 }],
    [5, { hizb: 2, quarter: 1 }],
    [20, { hizb: 5, quarter: 4 }],
    [240, { hizb: 60, quarter: 4 }],
  ] as const)('maps global quarter %i to hizb %j', (rubElHizb, place) => {
    expect(hizbPlace(rubElHizb)).toEqual(place);
  });
});

describe('rubEndKind', () => {
  it.each([
    [1, 'rub'],
    [2, 'half'],
    [3, 'threeQuarters'],
    [4, 'hizb'],
    [20, 'hizb'],
  ] as const)('maps global quarter %i to %s', (rubElHizb, kind) => {
    expect(rubEndKind(rubElHizb)).toBe(kind);
  });
});

describe('isLastOfRub', () => {
  it('is true when there is no next ayah', () => {
    expect(isLastOfRub({ rubElHizb: 3 }, null)).toBe(true);
    expect(isLastOfRub({ rubElHizb: 3 }, undefined)).toBe(true);
  });

  it('is true when the next ayah starts a new rub', () => {
    expect(isLastOfRub({ rubElHizb: 3 }, { rubElHizb: 4 })).toBe(true);
  });

  it('is false when the next ayah shares the same rub', () => {
    expect(isLastOfRub({ rubElHizb: 3 }, { rubElHizb: 3 })).toBe(false);
  });
});
