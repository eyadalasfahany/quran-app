import type { HighlightColor } from '@/features/library/data/model';

import type { ChapterRecord } from './data/chapters';
import type { VerseRecord } from './data/verses';

export type ReadingRow =
  | {
      type: 'surah-header';
      key: string;
      chapter: ChapterRecord;
    }
  | {
      type: 'bismillah';
      key: string;
      text: string;
    }
  | {
      type: 'ayah';
      key: string;
      /** The Hafs verse the row is keyed by: the group's first Hafs verse for a riwayah row (ADR 0100). */
      verse: VerseRecord;
      /** Set on a riwayah row: the group's text, numbers and face. Absent on a Hafs row. */
      riwayah?: RiwayahRowInfo;
    };

/** A riwayah row (ADR 0100): one group of riwayah ayahs, drawn in its own face, over the Hafs verses it covers. */
export type RiwayahRowInfo = {
  face: string;
  /** The drawn text: each ayah's text and mark, joined by a space. */
  text: string;
  /** The riwayah's own ayah numbers of the group (one, or two for a split). */
  numbers: number[];
  chapterId: number;
  hafsFirst: number;
  hafsLast: number;
};

export type ReadingListMode = 'reading' | 'focus';

export type AyahRowState = {
  selected: boolean;
  recited: boolean;
  highlightColor: HighlightColor | null;
};
