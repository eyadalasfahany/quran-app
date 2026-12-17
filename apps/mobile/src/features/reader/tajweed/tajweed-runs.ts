import { tajweedColorNames, type TajweedColorName } from '@quran/design-tokens';

// Tajweed colour runs of one ayah (ADR 0121). The data stores `start.end.colour` per run, joined by ",". Offsets are
// UTF-16 code units (JS string indexes) into the ayah's text, end exclusive. Pure: no storage, no rendering.

export type TajweedRun = { start: number; end: number; colour: TajweedColorName };

export type TajweedPiece = { text: string; colour: TajweedColorName | null };

const INTEGER = /^\d+$/;

function parseRun(part: string): TajweedRun | null {
  const fields = part.split('.');
  if (fields.length !== 3 || !fields.every((field) => INTEGER.test(field))) {
    return null;
  }
  const [start, end, index] = fields.map(Number) as [number, number, number];
  const colour = tajweedColorNames[index];
  if (colour === undefined || end <= start) {
    return null;
  }
  return { colour, end, start };
}

/**
 * The runs of one ayah, in order. A malformed part or an unknown colour index is skipped, and a run that starts
 * before the previous run ends is skipped too, so the result never overlaps. An empty string means no colour.
 */
export function parseTajweedRuns(raw: string): TajweedRun[] {
  if (raw.length === 0) {
    return [];
  }
  const runs: TajweedRun[] = [];
  let previousEnd = 0;
  for (const part of raw.split(',')) {
    const run = parseRun(part.trim());
    if (run === null || run.start < previousEnd) {
      continue;
    }
    runs.push(run);
    previousEnd = run.end;
  }
  return runs;
}

/**
 * Splits `text`, which starts at `offset` in its ayah, into pieces by the runs. Every character is kept: the pieces'
 * text joined is `text` exactly. A piece outside every run has a null colour.
 */
/** The runs whose colour is not switched off (ADR 0121). A new array; callers memoise it. */
export function visibleRuns(runs: readonly TajweedRun[], hidden: readonly TajweedColorName[]): TajweedRun[] {
  if (hidden.length === 0) {
    return [...runs];
  }
  return runs.filter((run) => !hidden.includes(run.colour));
}

export function splitByRuns(text: string, offset: number, runs: readonly TajweedRun[]): TajweedPiece[] {
  const pieces: TajweedPiece[] = [];
  let cursor = 0;

  const push = (from: number, to: number, colour: TajweedColorName | null) => {
    if (to > from) {
      pieces.push({ colour, text: text.slice(from, to) });
    }
  };

  for (const run of runs) {
    const from = Math.max(run.start - offset, cursor, 0);
    const to = Math.min(run.end - offset, text.length);
    if (to <= from) {
      continue;
    }
    push(cursor, from, null);
    push(from, to, run.colour);
    cursor = to;
  }
  push(cursor, text.length, null);

  return pieces;
}
