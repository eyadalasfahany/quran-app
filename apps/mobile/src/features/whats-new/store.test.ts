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

describe('useAppPopupStore tab-intro flag', () => {
  it('starts hidden and follows the setter', () => {
    expect(useAppPopupStore.getState().tabIntroVisible).toBe(false);
    useAppPopupStore.getState().setTabIntroVisible(true);
    expect(useAppPopupStore.getState().tabIntroVisible).toBe(true);
    useAppPopupStore.getState().setTabIntroVisible(false);
    expect(useAppPopupStore.getState().tabIntroVisible).toBe(false);
  });
});

describe('useAppPopupStore whats-new flag', () => {
  it('starts hidden and follows the setter', () => {
    expect(useAppPopupStore.getState().whatsNewVisible).toBe(false);
    useAppPopupStore.getState().setWhatsNewVisible(true);
    expect(useAppPopupStore.getState().whatsNewVisible).toBe(true);
    useAppPopupStore.getState().setWhatsNewVisible(false);
    expect(useAppPopupStore.getState().whatsNewVisible).toBe(false);
  });
});

describe('useAppPopupStore tab-intro claim (ADR 0119 §6)', () => {
  beforeEach(() => {
    useAppPopupStore.setState({ whatsNewVisible: false, tabIntroVisible: false, tabIntroId: null });
  });

  it('gives the claim to the first tab and refuses a second one', () => {
    const { claimTabIntro } = useAppPopupStore.getState();
    expect(claimTabIntro('home')).toBe(true);
    expect(claimTabIntro('menu')).toBe(false);
    expect(useAppPopupStore.getState()).toMatchObject({ tabIntroId: 'home', tabIntroVisible: true });
  });

  it('refuses the claim while «What\'s new» is on screen', () => {
    useAppPopupStore.getState().setWhatsNewVisible(true);
    expect(useAppPopupStore.getState().claimTabIntro('home')).toBe(false);
    expect(useAppPopupStore.getState().tabIntroId).toBeNull();
  });

  it('releases only for the tab that holds it', () => {
    const { claimTabIntro, releaseTabIntro } = useAppPopupStore.getState();
    claimTabIntro('home');
    releaseTabIntro('menu');
    expect(useAppPopupStore.getState().tabIntroId).toBe('home');
    releaseTabIntro('home');
    expect(useAppPopupStore.getState()).toMatchObject({ tabIntroId: null, tabIntroVisible: false });
  });
});

describe('useAppPopupStore news claim (ADR 0134)', () => {
  const idle = {
    forceUpdateChecked: true,
    forceUpdateVisible: false,
    whatsNewVisible: false,
    whatsNewStatus: 'idle' as const,
    tabIntroId: null,
    newsVisible: false,
  };

  beforeEach(() => {
    useAppPopupStore.setState(idle);
  });

  it('opens once when nothing else is up or due, and refuses a second claim', () => {
    expect(useAppPopupStore.getState().claimNews()).toBe(true);
    expect(useAppPopupStore.getState().newsVisible).toBe(true);
    expect(useAppPopupStore.getState().claimNews()).toBe(false);
  });

  it.each([
    ['the force-update check is unsettled', { forceUpdateChecked: false }],
    ['the force-update pop-up is up', { forceUpdateVisible: true }],
    ['«What\'s new» is on screen', { whatsNewVisible: true }],
    ['«What\'s new» is still checking', { whatsNewStatus: 'checking' }],
    ['«What\'s new» is due', { whatsNewStatus: 'waiting' }],
    ['«What\'s new» was shown this session', { whatsNewStatus: 'shown' }],
    ['a tab intro is up', { tabIntroId: 'home' }],
  ] as const)('refuses the claim when %s', (_, state) => {
    useAppPopupStore.setState(state);
    expect(useAppPopupStore.getState().claimNews()).toBe(false);
    expect(useAppPopupStore.getState().newsVisible).toBe(false);
  });

  it('makes «What\'s new» and the tab intros wait while the news sheet is up', () => {
    useAppPopupStore.getState().claimNews();
    expect(useAppPopupStore.getState().claimTabIntro('home')).toBe(false);
    expect(useAppPopupStore.getState().tabIntroId).toBeNull();
  });

  it('releases the claim', () => {
    useAppPopupStore.getState().claimNews();
    useAppPopupStore.getState().releaseNews();
    expect(useAppPopupStore.getState().newsVisible).toBe(false);
  });
});
