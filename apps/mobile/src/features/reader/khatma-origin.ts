import { create } from 'zustand';

type KhatmaOriginState = {
  /** The khatma the reader was opened from (`/read/<key>?khatma=<id>`). */
  planId: string | null;
  setPlanId: (planId: string | null) => void;
};

// The ayah sheet is its own route, so it reads the origin here instead of from a prop (ADR 0130 item 7).
export const useKhatmaOrigin = create<KhatmaOriginState>((set) => ({
  planId: null,
  setPlanId: (planId) => {
    set({ planId });
  },
}));
