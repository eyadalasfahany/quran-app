import { parseTajweedRuns, splitByRuns, visibleRuns } from './tajweed-runs';

describe('parseTajweedRuns', () => {
  it('reads start, end and colour index, in order', () => {
    expect(parseTajweedRuns('0.3.7,12.15.2')).toEqual([
      { colour: 'grey', end: 3, start: 0 },
      { colour: 'orange', end: 15, start: 12 },
    ]);
  });

  it('reads an empty string as no colour', () => {
    expect(parseTajweedRuns('')).toEqual([]);
  });

  it.each(['x.3.7', '0.3', '0.3.7.1', '0.3.-1', '1.2.3.4', '0.a.1', '5.5.1', '6.2.1', '0.3.8', '0.3.99'])(
    'skips the malformed part %p and keeps the rest',
    (bad) => {
      expect(parseTajweedRuns(`${bad},4.6.0`)).toEqual([{ colour: 'darkred', end: 6, start: 4 }]);
    },
  );

  it('skips a run that starts before the previous one ends', () => {
    expect(parseTajweedRuns('0.5.1,3.8.2')).toEqual([{ colour: 'red', end: 5, start: 0 }]);
  });
});

describe('splitByRuns', () => {
  const TEXT = 'alpha beta gamma';

  it('keeps every character, with null outside the runs', () => {
    const pieces = splitByRuns(TEXT, 0, [{ colour: 'red', end: 5, start: 0 }]);

    expect(pieces).toEqual([
      { colour: 'red', text: 'alpha' },
      { colour: null, text: ' beta gamma' },
    ]);
    expect(pieces.map((piece) => piece.text).join('')).toBe(TEXT);
  });

  it('returns one null piece when there are no runs', () => {
    expect(splitByRuns(TEXT, 0, [])).toEqual([{ colour: null, text: TEXT }]);
  });

  it('applies runs by their position in the ayah, for a piece that starts later', () => {
    const runs = [
      { colour: 'green' as const, end: 10, start: 6 },
      { colour: 'gold' as const, end: 16, start: 11 },
    ];
    const pieces = splitByRuns('beta gamma', 6, runs);

    expect(pieces).toEqual([
      { colour: 'green', text: 'beta' },
      { colour: null, text: ' ' },
      { colour: 'gold', text: 'gamma' },
    ]);
    expect(pieces.map((piece) => piece.text).join('')).toBe('beta gamma');
  });

  it('clips a run that crosses the piece edges and ignores runs outside it', () => {
    const runs = [
      { colour: 'red' as const, end: 9, start: 4 },
      { colour: 'grey' as const, end: 40, start: 30 },
    ];
    const pieces = splitByRuns('abcdefghij', 2, runs);

    expect(pieces).toEqual([
      { colour: null, text: 'ab' },
      { colour: 'red', text: 'cdefg' },
      { colour: null, text: 'hij' },
    ]);
    expect(pieces.map((piece) => piece.text).join('')).toBe('abcdefghij');
  });

  it('keeps every code unit when a run ends inside a surrogate pair', () => {
    const text = 'a\uD83D\uDE00b';
    const pieces = splitByRuns(text, 0, [{ colour: 'orange', end: 2, start: 0 }]);

    expect(pieces.map((piece) => piece.text).join('')).toBe(text);
  });

  it('returns no pieces for empty text', () => {
    expect(splitByRuns('', 3, [{ colour: 'red', end: 9, start: 0 }])).toEqual([]);
  });
});

describe('visibleRuns', () => {
  const runs = [
    { colour: 'grey' as const, end: 3, start: 0 },
    { colour: 'red' as const, end: 6, start: 4 },
    { colour: 'grey' as const, end: 9, start: 7 },
  ];

  it('drops the runs of the hidden colours and keeps the order', () => {
    expect(visibleRuns(runs, ['grey'])).toEqual([{ colour: 'red', end: 6, start: 4 }]);
  });

  it('returns every run when nothing is hidden, as a new array', () => {
    const visible = visibleRuns(runs, []);
    expect(visible).toEqual(runs);
    expect(visible).not.toBe(runs);
  });

  it('returns no runs when every colour in them is hidden', () => {
    expect(visibleRuns(runs, ['grey', 'red'])).toEqual([]);
  });
});
