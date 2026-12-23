import { useMushafOfferStore } from './offer-store';

beforeEach(() => {
  useMushafOfferStore.setState({ declined: {}, returnNote: null });
});

describe('useMushafOfferStore', () => {
  it('records a decline per riwayah and clears it', () => {
    const { decline, clearDeclined } = useMushafOfferStore.getState();
    decline('warsh');
    expect(useMushafOfferStore.getState().declined).toEqual({ warsh: true });
    decline('qalun');
    expect(useMushafOfferStore.getState().declined).toEqual({ qalun: true, warsh: true });
    clearDeclined('warsh');
    expect(useMushafOfferStore.getState().declined).toEqual({ qalun: true });
  });

  it('clearing an undeclared riwayah changes nothing', () => {
    const before = useMushafOfferStore.getState().declined;
    useMushafOfferStore.getState().clearDeclined('shubah');
    expect(useMushafOfferStore.getState().declined).toBe(before);
  });

  it('shows and clears the return note', () => {
    useMushafOfferStore.getState().showReturnNote('hafs');
    expect(useMushafOfferStore.getState().returnNote).toBe('hafs');
    useMushafOfferStore.getState().clearReturnNote();
    expect(useMushafOfferStore.getState().returnNote).toBeNull();
  });
});
