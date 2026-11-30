import { create } from 'zustand';

type AppPopupStore = {
  /** True once the force-update store check has settled (success, failure or offline); «What's new» waits for it. */
  forceUpdateChecked: boolean;
  setForceUpdateChecked: (checked: boolean) => void;
  /** True while the force-update pop-up is on screen; «What's new» never shows alongside it. */
  forceUpdateVisible: boolean;
  setForceUpdateVisible: (visible: boolean) => void;
};

export const useAppPopupStore = create<AppPopupStore>((set) => ({
  forceUpdateChecked: false,
  setForceUpdateChecked: (forceUpdateChecked) => set({ forceUpdateChecked }),
  forceUpdateVisible: false,
  setForceUpdateVisible: (forceUpdateVisible) => set({ forceUpdateVisible }),
}));
