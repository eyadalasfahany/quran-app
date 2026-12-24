import { create } from 'zustand';

import type { SvgMushafKey } from '@/core/mushaf-pack';

import type { RiwayahNumbering } from './riwayah-verse';

// ADR 0123: the word meanings tab sits after the tafsir tab.
export type PanelTab = 'actions' | 'tafsir' | 'meanings';

type ReaderSelectionState = {
  verseKey: string | null;
  /** The riwayah shown where the ayah was tapped (ADR 0100): its text is drawn in the sheet. */
  riwayah: SvgMushafKey;
  /** The numbering of `verseKey`: a riwayah page tap is the riwayah's own number, Reading and Focus keys are Hafs. */
  numbering: RiwayahNumbering;
  /** The ayah whose sheet is open (the /ayah route). */
  sheetVerseKey: string | null;
  /** Reading mode: tafsir passages show under each ayah in the list. */
  inlineTafsirOpen: boolean;
  selectVerse: (verseKey: string, riwayah?: SvgMushafKey, numbering?: RiwayahNumbering) => void;
  setSheetVerseKey: (verseKey: string | null) => void;
  toggleInlineTafsir: () => void;
};

const initialSelection = {
  verseKey: null,
  riwayah: 'hafs' as SvgMushafKey,
  numbering: 'hafs' as RiwayahNumbering,
  sheetVerseKey: null,
  inlineTafsirOpen: false,
};

export const useReaderSelection = create<ReaderSelectionState>((set) => ({
  ...initialSelection,
  selectVerse: (verseKey, riwayah = 'hafs', numbering = riwayah === 'hafs' ? 'hafs' : 'riwayah') => {
    set({ numbering, riwayah, verseKey });
  },
  setSheetVerseKey: (sheetVerseKey) => {
    set({ sheetVerseKey });
  },
  toggleInlineTafsir: () => {
    set((state) => ({ inlineTafsirOpen: !state.inlineTafsirOpen }));
  },
}));

/** The ayah the reader has open in the sheet. */
export function pressedVerseKey(state: ReaderSelectionState): string | null {
  return state.sheetVerseKey;
}

export function resetReaderSelection(): void {
  useReaderSelection.setState(initialSelection);
}
