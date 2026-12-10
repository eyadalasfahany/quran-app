import { hizbPlace } from './page-place';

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
