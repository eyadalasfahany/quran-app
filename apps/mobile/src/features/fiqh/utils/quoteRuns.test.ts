import type { FiqhQuoteLink } from '../api/fiqh-api';

import type { TextLink } from './quoteLinks';
import { quoteRuns } from './quoteRuns';

// Placeholder text only (ADR 0106): plain letters so the offsets read easily.
const TEXT = 'abcdefghij';

const PAYLOAD: FiqhQuoteLink = { kind: 'ayah', start: 0, end: 1, verse_key: '1:1', collection: null, hadith_number: null };

function link(start: number, end: number, label = 'x'): TextLink {
  return { start, end, link: PAYLOAD, label };
}

// Each run as [start, end, inFocus, link index or -1], so the list reads in one line.
function summary(runs: ReturnType<typeof quoteRuns>, links: TextLink[]) {
  return runs.map((run) => [run.start, run.end, run.inFocus, run.link === null ? -1 : links.indexOf(run.link)]);
}

describe('quoteRuns', () => {
  it('gives one plain run when there is no focus and no link', () => {
    expect(quoteRuns(TEXT, null, [])).toEqual([{ start: 0, end: 10, inFocus: false, link: null }]);
  });

  it('gives no runs for an empty text', () => {
    expect(quoteRuns('', null, [])).toEqual([]);
  });

  it('cuts at the focus edges and marks the middle run as in focus', () => {
    const runs = quoteRuns(TEXT, { start: 2, end: 6 }, []);
    expect(summary(runs, [])).toEqual([
      [0, 2, false, -1],
      [2, 6, true, -1],
      [6, 10, false, -1],
    ]);
  });

  it('keeps a link wholly inside the focus in one run, inside the focus', () => {
    const links = [link(3, 5)];
    const runs = quoteRuns(TEXT, { start: 2, end: 8 }, links);
    expect(summary(runs, links)).toEqual([
      [0, 2, false, -1],
      [2, 3, true, -1],
      [3, 5, true, 0],
      [5, 8, true, -1],
      [8, 10, false, -1],
    ]);
  });

  it('splits a link that crosses the focus start into two runs with the same link', () => {
    const links = [link(1, 4)];
    const runs = quoteRuns(TEXT, { start: 2, end: 8 }, links);
    expect(summary(runs, links)).toEqual([
      [0, 1, false, -1],
      [1, 2, false, 0],
      [2, 4, true, 0],
      [4, 8, true, -1],
      [8, 10, false, -1],
    ]);
  });

  it('splits a link that crosses the focus end into two runs with the same link', () => {
    const links = [link(6, 9)];
    const runs = quoteRuns(TEXT, { start: 2, end: 8 }, links);
    expect(summary(runs, links)).toEqual([
      [0, 2, false, -1],
      [2, 6, true, -1],
      [6, 8, true, 0],
      [8, 9, false, 0],
      [9, 10, false, -1],
    ]);
  });

  it('keeps a link wholly outside the focus outside it', () => {
    const links = [link(8, 10)];
    const runs = quoteRuns(TEXT, { start: 2, end: 5 }, links);
    expect(summary(runs, links)).toEqual([
      [0, 2, false, -1],
      [2, 5, true, -1],
      [5, 8, false, -1],
      [8, 10, false, 0],
    ]);
  });

  it('gives adjacent links their own runs', () => {
    const links = [link(0, 3, 'a'), link(3, 6, 'b')];
    const runs = quoteRuns(TEXT, null, links);
    expect(summary(runs, links)).toEqual([
      [0, 3, false, 0],
      [3, 6, false, 1],
      [6, 10, false, -1],
    ]);
  });

  it('gives link runs with no focus at all', () => {
    const links = [link(4, 7)];
    const runs = quoteRuns(TEXT, null, links);
    expect(summary(runs, links)).toEqual([
      [0, 4, false, -1],
      [4, 7, false, 0],
      [7, 10, false, -1],
    ]);
  });

  it('covers the whole text in order, with no empty run', () => {
    const links = [link(1, 2), link(5, 9)];
    const runs = quoteRuns(TEXT, { start: 0, end: 6 }, links);
    expect(runs.map((run) => TEXT.slice(run.start, run.end)).join('')).toBe(TEXT);
    expect(runs.every((run) => run.end > run.start)).toBe(true);
  });
});
