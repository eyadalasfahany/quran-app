import { create } from 'zustand';

/**
 * «What's new» as far as the other pop-ups are concerned: `checking` until its announcement check settles, `waiting`
 * when one is due, `idle` when none is, and `shown` once it has been on screen this session.
 */
export type WhatsNewStatus = 'checking' | 'idle' | 'waiting' | 'shown';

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
  whatsNewStatus: WhatsNewStatus;
  setWhatsNewStatus: (status: WhatsNewStatus) => void;
  /** True while a tab's first-open intro is on screen; «What's new» waits for it (ADR 0119). */
  tabIntroVisible: boolean;
  setTabIntroVisible: (visible: boolean) => void;
  /** The tab whose intro is open, or null. Claimed atomically, so two pop-ups never open in the same commit (ADR 0119 §6). */
  tabIntroId: string | null;
  /** Opens `id`'s intro unless «What's new», the news sheet or another intro is up; returns whether it did. */
  claimTabIntro: (id: string) => boolean;
  /** Closes `id`'s intro; a release by a tab that does not hold it does nothing. */
  releaseTabIntro: (id: string) => void;
  /** True while the «أخبار طيبة» sheet is up or waiting to hide; «What's new» and the tab intros wait for it (ADR 0134). */
  newsVisible: boolean;
  /** True while the news sheet is on screen. Closing it sets this at once; `releaseNews` follows once it has hidden. */
  newsOpen: boolean;
  /** Opens the news sheet unless a pop-up is up or «What's new» is due or shown; returns whether it did. */
  claimNews: () => boolean;
  closeNews: () => void;
  releaseNews: () => void;
};

export const useAppPopupStore = create<AppPopupStore>((set, get) => ({
  forceUpdateChecked: false,
  setForceUpdateChecked: (forceUpdateChecked) => set({ forceUpdateChecked }),
  forceUpdateVisible: false,
  setForceUpdateVisible: (forceUpdateVisible) => set({ forceUpdateVisible }),
  whatsNewVisible: false,
  setWhatsNewVisible: (whatsNewVisible) => set({ whatsNewVisible }),
  whatsNewStatus: 'checking',
  setWhatsNewStatus: (whatsNewStatus) => set({ whatsNewStatus }),
  tabIntroVisible: false,
  setTabIntroVisible: (tabIntroVisible) => set({ tabIntroVisible }),
  tabIntroId: null,
  claimTabIntro: (id) => {
    const state = get();
    if (state.whatsNewVisible || state.newsVisible || state.tabIntroId !== null) {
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
  newsVisible: false,
  newsOpen: false,
  claimNews: () => {
    const state = get();
    if (
      !state.forceUpdateChecked ||
      state.forceUpdateVisible ||
      state.whatsNewVisible ||
      state.whatsNewStatus !== 'idle' ||
      state.tabIntroId !== null ||
      state.newsVisible
    ) {
      return false;
    }
    set({ newsVisible: true, newsOpen: true });
    return true;
  },
  closeNews: () => set({ newsOpen: false }),
  releaseNews: () => set({ newsVisible: false, newsOpen: false }),
}));
