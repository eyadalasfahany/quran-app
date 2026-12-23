import type { RiwayahGroup } from '@/core/riwayah-text';

/**
 * What a riwayah group draws (ADR 0100): one drawn string, its face and the riwayah's numbers. One function, used by
 * every screen that shows a riwayah verse, so the text and the numbers agree everywhere.
 */
export type RiwayahDrawing = {
  text: string;
  face: string;
  numbers: number[];
};

/**
 * Each ayah's text and mark, with nothing between them (the mark already starts with its own no-break space when the
 * source has one, so the ayah is its bytes exactly). Ayahs of a group are joined by one ordinary space.
 */
export function riwayahGroupText(group: RiwayahGroup): string {
  return group.ayahs.map((ayah) => ayah.text + ayah.mark).join(' ');
}

/**
 * The text of a Reading row or Focus stage, whose header or medallion already shows the number: one ayah is its text
 * alone, as in Hafs; a group of several keeps each ayah's mark, so the reader sees where each ends.
 */
export function riwayahRowText(group: RiwayahGroup): string {
  const [only] = group.ayahs;
  return group.ayahs.length === 1 && only !== undefined ? only.text : riwayahGroupText(group);
}

export function riwayahDrawing(group: RiwayahGroup, face: string): RiwayahDrawing {
  return {
    text: riwayahGroupText(group),
    face,
    numbers: group.ayahs.map((ayah) => ayah.number),
  };
}

/** The riwayah numbers of a group as one label, a range when they run on (253–254), a list otherwise (1 و 2). */
export function riwayahNumbersLabel(numbers: readonly number[], formatNumber: (value: number) => string, joiner: string): string {
  if (numbers.length === 0) {
    return '';
  }
  const first = numbers[0] ?? 0;
  const last = numbers[numbers.length - 1] ?? first;
  const contiguous = numbers.every((value, index) => value === first + index);
  if (contiguous && numbers.length >= 2) {
    return `${formatNumber(first)}–${formatNumber(last)}`;
  }
  return numbers.map(formatNumber).join(joiner);
}
