import { create } from 'zustand';

type AppPopupStore = {
  /** True once the force-update store check has settled (success, failure or offline); «What's new» waits for it. */
  forceUpdateChecked: boolean;
  setForceUpdateChecked: (checked: boolean) => void;
  /** True while the force-update pop-up is on screen; «What's new» never shows alongside it. */
  forceUpdateVisible: boolean;
  setForceUpdateVisible: (visible: boolean) => void;
  /** True while the «What's new» dialog is on screen; a tab intro waits for it (ADR 0119). */
  whatsNewVisible: boolean;
  setWhatsNewVisible: (visible: boolean) => void;
  /** True while a tab's first-open intro is on screen; «What's new» waits for it (ADR 0119). */
  tabIntroVisible: boolean;
  setTabIntroVisible: (visible: boolean) => void;
  /** The tab whose intro is open, or null. Claimed atomically, so two pop-ups never open in the same commit (ADR 0119 §6). */
  tabIntroId: string | null;
  /** Opens `id`'s intro unless «What's new» or another intro is up; returns whether it did. */
  claimTabIntro: (id: string) => boolean;
  /** Closes `id`'s intro; a release by a tab that does not hold it does nothing. */
  releaseTabIntro: (id: string) => void;
};

export const useAppPopupStore = create<AppPopupStore>((set, get) => ({
  forceUpdateChecked: false,
  setForceUpdateChecked: (forceUpdateChecked) => set({ forceUpdateChecked }),
  forceUpdateVisible: false,
  setForceUpdateVisible: (forceUpdateVisible) => set({ forceUpdateVisible }),
  whatsNewVisible: false,
  setWhatsNewVisible: (whatsNewVisible) => set({ whatsNewVisible }),
  tabIntroVisible: false,
  setTabIntroVisible: (tabIntroVisible) => set({ tabIntroVisible }),
  tabIntroId: null,
  claimTabIntro: (id) => {
    const state = get();
    if (state.whatsNewVisible || state.tabIntroId !== null) {
      return state.tabIntroId === id;
    }
    set({ tabIntroId: id, tabIntroVisible: true });
    return true;
  },
  releaseTabIntro: (id) => {
    if (get().tabIntroId === id) {
      set({ tabIntroId: null, tabIntroVisible: false });
    }
  },
}));
