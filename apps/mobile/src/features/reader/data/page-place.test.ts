import { divisionStart, divisionStartOnPage, hizbPlace, isLastOfRub, rubEndKind } from './page-place';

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

describe('divisionStart', () => {
  const same = { juz: 1, hizb: 1, rubElHizb: 1 };

  it('returns null when there is no previous place', () => {
    expect(divisionStart(null, { juz: 2, hizb: 2, rubElHizb: 5 })).toBeNull();
    expect(divisionStart(undefined, same)).toBeNull();
  });

  it('prefers juz over hizb and rub', () => {
    expect(divisionStart(same, { juz: 2, hizb: 2, rubElHizb: 5 })).toEqual({ kind: 'juz', n: 2 });
  });

  it('reports hizb when juz is unchanged', () => {
    expect(divisionStart(same, { juz: 1, hizb: 2, rubElHizb: 5 })).toEqual({ kind: 'hizb', n: 2 });
  });

  it('counts the rub over the whole mushaf, not within its hizb', () => {
    expect(divisionStart(same, { juz: 1, hizb: 1, rubElHizb: 2 })).toEqual({ kind: 'rub', n: 2 });
    expect(divisionStart({ juz: 1, hizb: 2, rubElHizb: 5 }, { juz: 1, hizb: 2, rubElHizb: 6 })).toEqual({
      kind: 'rub',
      n: 6,
    });
    expect(divisionStart({ juz: 30, hizb: 60, rubElHizb: 239 }, { juz: 30, hizb: 60, rubElHizb: 240 })).toEqual({
      kind: 'rub',
      n: 240,
    });
  });

  it('returns null when nothing changed', () => {
    expect(divisionStart(same, same)).toBeNull();
  });
});

describe('divisionStartOnPage', () => {
  it('finds a mid-page rub start', () => {
    expect(
      divisionStartOnPage(
        [
          { juz: 1, hizb: 1, rubElHizb: 1 },
          { juz: 1, hizb: 1, rubElHizb: 1 },
          { juz: 1, hizb: 1, rubElHizb: 2 },
        ],
        { juz: 1, hizb: 1, rubElHizb: 1 },
      ),
    ).toEqual({ kind: 'rub', n: 2 });
  });

  it('prefers juz when several boundaries fall on the page', () => {
    expect(
      divisionStartOnPage(
        [
          { juz: 1, hizb: 2, rubElHizb: 8 },
          { juz: 2, hizb: 3, rubElHizb: 9 },
        ],
        { juz: 1, hizb: 2, rubElHizb: 8 },
      ),
    ).toEqual({ kind: 'juz', n: 2 });
  });

  it('returns null when the page stays inside one division', () => {
    expect(
      divisionStartOnPage(
        [
          { juz: 1, hizb: 1, rubElHizb: 1 },
          { juz: 1, hizb: 1, rubElHizb: 1 },
        ],
        { juz: 1, hizb: 1, rubElHizb: 1 },
      ),
    ).toBeNull();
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
