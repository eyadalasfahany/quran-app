import { create } from 'zustand';

import type { SvgMushafKey } from '@/core/mushaf-pack';

type MushafOfferStore = {
  /** Riwayat the reader declined this session. In memory only: a restart offers again. */
  declined: Partial<Record<SvgMushafKey, true>>;
  /** The chosen mushaf to return to after a non-Hafs recitation stopped, or null. */
  returnNote: SvgMushafKey | null;
  decline: (key: SvgMushafKey) => void;
  clearDeclined: (key: SvgMushafKey) => void;
  showReturnNote: (chosen: SvgMushafKey) => void;
  clearReturnNote: () => void;
};

export const useMushafOfferStore = create<MushafOfferStore>()((set) => ({
  declined: {},
  returnNote: null,
  decline: (key) => set((state) => ({ declined: { ...state.declined, [key]: true } })),
  clearDeclined: (key) =>
    set((state) => {
      if (state.declined[key] === undefined) {
        return state;
      }
      const declined = { ...state.declined };
      delete declined[key];
      return { declined };
    }),
  showReturnNote: (returnNote) => set({ returnNote }),
  clearReturnNote: () => set((state) => (state.returnNote === null ? state : { returnNote: null })),
}));
