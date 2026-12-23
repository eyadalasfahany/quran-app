import type { RiwayahGroup } from '@/core/riwayah-text';
import type { RiwayahRowSource } from '@/features/reader/reading-window';

// A Warsh-numbered row source for tests (FIXTURE text and marks, not Quran). Fatiha: Hafs 1:1 has no group (the unnumbered
// basmala) and Hafs 2-7 are riwayah 1-6. Al-Baqarah: Hafs 1-252 are riwayah 1-252, Hafs 255 holds riwayah 253 and 254,
// and Hafs 256-286 are riwayah 255-285, so the riwayah count is 285 (ADR 0100). Hafs 253-254 repeat numbers (fixture only).

function group(hafsFirst: number, numbers: number[]): RiwayahGroup {
  return {
    hafsFirst,
    hafsLast: hafsFirst,
    ayahs: numbers.map((number) => ({ number, text: `FIXTURE ${number}`, mark: `M${number}`, hafsFirst, hafsWords: [] })),
  };
}

const FATIHA: RiwayahGroup[] = [2, 3, 4, 5, 6, 7].map((hafs) => group(hafs, [hafs - 1]));

// Hafs 253 and 254 are fixture-only groups that repeat riwayah 253 and 254, so every Hafs verse is covered (real data covers each).
const BAQARAH: RiwayahGroup[] = [
  ...Array.from({ length: 252 }, (_, index) => group(index + 1, [index + 1])),
  group(253, [253]),
  group(254, [254]),
  group(255, [253, 254]),
  ...Array.from({ length: 31 }, (_, index) => group(256 + index, [255 + index])),
];

const COUNTS: Record<number, number> = { 1: 6, 2: 285 };

export function warshFixtureSource(): RiwayahRowSource {
  return {
    face: 'KFGQPCWarsh',
    surahAyahCount: (surah) => COUNTS[surah] ?? null,
    groups: (surah) => (surah === 1 ? FATIHA : surah === 2 ? BAQARAH : []),
  };
}
