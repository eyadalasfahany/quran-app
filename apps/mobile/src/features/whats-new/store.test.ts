import { useAppPopupStore } from './store';

describe('useAppPopupStore', () => {
  it('starts hidden and follows the setter', () => {
    expect(useAppPopupStore.getState().forceUpdateVisible).toBe(false);
    useAppPopupStore.getState().setForceUpdateVisible(true);
    expect(useAppPopupStore.getState().forceUpdateVisible).toBe(true);
    useAppPopupStore.getState().setForceUpdateVisible(false);
    expect(useAppPopupStore.getState().forceUpdateVisible).toBe(false);
  });

  it('starts unchecked and follows the setter', () => {
    expect(useAppPopupStore.getState().forceUpdateChecked).toBe(false);
    useAppPopupStore.getState().setForceUpdateChecked(true);
    expect(useAppPopupStore.getState().forceUpdateChecked).toBe(true);
  });
});
