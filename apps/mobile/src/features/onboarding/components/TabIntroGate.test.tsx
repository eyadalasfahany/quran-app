import { act, fireEvent, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { i18n } from '@/core/i18n';
import { storage, storageKeys } from '@/core/storage/mmkv';
import { ThemeProvider } from '@/core/theme';
import { useAppPopupStore } from '@/features/whats-new/store';

import { locales, renderUi } from '../../../../jest/render-ui';
import { hasSeenTabIntro, TAB_INTRO_IDS, type TabIntroId } from '../tab-intro-state';
import { TAB_INTROS } from '../tab-intros';

import { TabIntroGate } from './TabIntroGate';

// The focus the gate reads from expo-router; a test flips it and rerenders.
const mockFocus = { value: true };

jest.mock('expo-router', () => ({
  useIsFocused: () => mockFocus.value,
}));

// The OTA state the gate reads. Updates are enabled, as in a release build. Read lazily: the mock factory runs at import.
const mockUpdates = { isEnabled: true, isChecking: false, isDownloading: false, isUpdatePending: false };

jest.mock('expo-updates', () => ({
  get isEnabled() {
    return mockUpdates.isEnabled;
  },
  useUpdates: () => mockUpdates,
}));

// Draws each symbol as a plain view carrying its names, so the test can read which icon is shown.
jest.mock('expo-symbols', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { View: NativeView } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    SymbolView: ({ name }: { name: unknown }) =>
      createElement(NativeView, { accessibilityHint: JSON.stringify(name), testID: 'symbol' }),
  };
});

// The real sheet, wrapped so a test can read the props the gate last gave it.
const mockSheet: { props: { visible: boolean; onHidden?: () => void } | null } = { props: null };
jest.mock('./TabIntroSheet', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const actual = jest.requireActual<typeof import('./TabIntroSheet')>('./TabIntroSheet');
  return {
    TabIntroSheet: (props: Parameters<typeof actual.TabIntroSheet>[0]) => {
      mockSheet.props = props;
      return createElement(actual.TabIntroSheet, props);
    },
  };
});

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }),
}));

const SHOWN = { includeHiddenElements: true } as const;

// The keys come from TAB_INTROS as plain strings, as in the gate.
const translate = (key: string): string => i18n.t(key as never) as string;

/** Rerenders the gate inside act, so the focus or the store change reaches its effects before the asserts. */
async function rerenderGate(view: { rerender: (ui: ReactElement) => void }, id: TabIntroId) {
  await act(async () => {
    view.rerender(<ThemeProvider name="light">{gate(id)}</ThemeProvider>);
  });
}

function gate(id: TabIntroId = 'home') {
  return <TabIntroGate id={id} />;
}

function resetPopups(): void {
  useAppPopupStore.setState({
    forceUpdateChecked: true,
    forceUpdateVisible: false,
    whatsNewVisible: false,
    tabIntroVisible: false,
    tabIntroId: null,
  });
}

describe('TabIntroGate', () => {
  beforeEach(() => {
    storage.remove(storageKeys.tabIntrosSeen);
    storage.remove(storageKeys.discover.tourStep);
    mockFocus.value = true;
    Object.assign(mockUpdates, { isEnabled: true, isChecking: false, isDownloading: false, isUpdatePending: false });
    resetPopups();
  });

  it.each(locales)('shows the tab title and three rows when unseen, focused and not blocked (%s)', async (locale) => {
    const view = await renderUi(gate('home'), { locale });
    const def = TAB_INTROS.home;

    expect(view.getByText(translate(def.titleKey), SHOWN)).toBeOnTheScreen();
    expect(view.getByText(translate(def.lineKey), SHOWN)).toBeOnTheScreen();
    for (let index = 0; index < 3; index += 1) {
      expect(view.getByTestId(`tab-intro-home-row-${index}`, SHOWN)).toBeOnTheScreen();
      expect(view.getByText(translate(def.rows[index]?.titleKey ?? ''), SHOWN)).toBeOnTheScreen();
    }
  });

  it('keeps the sheet mounted, hidden, until the Modal reports it has gone (iOS blocks every touch otherwise)', async () => {
    const view = await renderUi(gate('home'));

    await act(async () => {
      fireEvent.press(view.getByTestId('tab-intro-home-ok', SHOWN));
    });

    // Still mounted, but hidden: unmounting the presented Modal here left iOS dead to touches.
    const hiding = mockSheet.props;
    expect(hiding?.visible).toBe(false);
    mockSheet.props = null;

    await act(async () => {
      hiding?.onHidden?.();
    });
    await rerenderGate(view, 'home');
    expect(mockSheet.props).toBeNull();
  });

  it('marks the tab seen on «حسنًا», hides the sheet, and never shows it again', async () => {
    const view = await renderUi(gate('home'));
    expect(view.getByTestId('tab-intro-home-ok', SHOWN)).toBeOnTheScreen();

    await act(async () => {
      fireEvent.press(view.getByTestId('tab-intro-home-ok', SHOWN));
    });

    expect(hasSeenTabIntro('home')).toBe(true);
    // It slides away first.
    await waitFor(() => expect(view.queryByTestId('tab-intro-home-card', SHOWN)).toBeNull());

    // Focus leaves and comes back on the same mount: a dismissed intro does not reopen.
    mockFocus.value = false;
    await rerenderGate(view, 'home');
    mockFocus.value = true;
    await rerenderGate(view, 'home');
    expect(view.queryByTestId('tab-intro-home-card', SHOWN)).toBeNull();
  });

  it('renders nothing when the intro was already seen in storage', async () => {
    storage.set(storageKeys.tabIntrosSeen, JSON.stringify(['home']));

    const view = await renderUi(gate('home'));

    expect(view.queryByTestId('tab-intro-home-card', SHOWN)).toBeNull();
    expect(view.queryByText(translate(TAB_INTROS.home.titleKey), SHOWN)).toBeNull();
  });

  it('waits while the tab is not focused, then shows when it becomes focused', async () => {
    mockFocus.value = false;
    const view = await renderUi(gate('mushaf'));
    expect(view.queryByTestId('tab-intro-mushaf-card', SHOWN)).toBeNull();

    mockFocus.value = true;
    await act(async () => {
      await rerenderGate(view, 'mushaf');
    });

    expect(view.getByTestId('tab-intro-mushaf-card', SHOWN)).toBeOnTheScreen();
  });

  it('stays open after focus leaves, until dismissed', async () => {
    const view = await renderUi(gate('listen'));
    expect(view.getByTestId('tab-intro-listen-card', SHOWN)).toBeOnTheScreen();

    mockFocus.value = false;
    await rerenderGate(view, 'listen');

    expect(view.getByTestId('tab-intro-listen-card', SHOWN)).toBeOnTheScreen();
  });

  describe.each([
    ['force update not checked', { forceUpdateChecked: false }],
    ['force update visible', { forceUpdateVisible: true }],
    ["What's new visible", { whatsNewVisible: true }],
  ])('blocked by %s', (_label, blocker) => {
    it('shows nothing while blocked, then shows once the blocker clears', async () => {
      useAppPopupStore.setState(blocker);
      const view = await renderUi(gate('menu'));
      expect(view.queryByTestId('tab-intro-menu-card', SHOWN)).toBeNull();

      await act(async () => {
        useAppPopupStore.setState(
          Object.fromEntries(Object.keys(blocker).map((key) => [key, key === 'forceUpdateChecked'])),
        );
      });

      expect(view.getByTestId('tab-intro-menu-card', SHOWN)).toBeOnTheScreen();
    });
  });

  it('is blocked by a Discover tour step, then shows once the step clears', async () => {
    storage.set(storageKeys.discover.tourStep, 'reader.mushaf');
    const view = await renderUi(gate('home'));
    expect(view.queryByTestId('tab-intro-home-card', SHOWN)).toBeNull();

    await act(async () => {
      storage.remove(storageKeys.discover.tourStep);
    });
    await rerenderGate(view, 'home');

    expect(view.getByTestId('tab-intro-home-card', SHOWN)).toBeOnTheScreen();
  });

  it('sets tabIntroVisible while open and clears it once it has hidden', async () => {
    const view = await renderUi(gate('home'));
    expect(useAppPopupStore.getState().tabIntroVisible).toBe(true);

    await act(async () => {
      fireEvent.press(view.getByTestId('tab-intro-home-ok', SHOWN));
    });
    // Still closing: iOS would drop a pop-up opened now.
    expect(useAppPopupStore.getState().tabIntroVisible).toBe(true);
    await act(async () => {
      mockSheet.props?.onHidden?.();
    });
    expect(useAppPopupStore.getState().tabIntroVisible).toBe(false);
  });

  it('clears tabIntroVisible on unmount while the intro is open', async () => {
    const view = await renderUi(gate('listen'));
    expect(useAppPopupStore.getState().tabIntroVisible).toBe(true);

    await act(async () => {
      view.unmount();
    });
    expect(useAppPopupStore.getState().tabIntroVisible).toBe(false);
  });

  it('leaves tabIntroVisible alone when a closed gate on another tab mounts and unmounts', async () => {
    const open = await renderUi(gate('home'));
    expect(useAppPopupStore.getState().tabIntroVisible).toBe(true);

    storage.set(storageKeys.tabIntrosSeen, JSON.stringify(['menu']));
    const closed = await renderUi(gate('menu'));
    expect(useAppPopupStore.getState().tabIntroVisible).toBe(true);
    await act(async () => {
      closed.unmount();
    });

    expect(useAppPopupStore.getState().tabIntroVisible).toBe(true);
    open.unmount();
  });

  describe.each([
    ['an OTA update is checking', 'isChecking'],
    ['an OTA update is downloading', 'isDownloading'],
    ['an OTA update is waiting to restart', 'isUpdatePending'],
  ] as const)('blocked while %s', (_label, flag) => {
    it('keeps the intro closed, then shows it once the update clears', async () => {
      mockUpdates[flag] = true;
      const view = await renderUi(gate('listen'));
      expect(view.queryByTestId('tab-intro-listen-card', SHOWN)).toBeNull();

      await act(async () => {
        mockUpdates[flag] = false;
      });
      await rerenderGate(view, 'listen');

      expect(view.getByTestId('tab-intro-listen-card', SHOWN)).toBeOnTheScreen();
    });
  });

  it('ignores the OTA state when updates are disabled (simulator and Expo Go)', async () => {
    mockUpdates.isEnabled = false;
    mockUpdates.isChecking = true;
    const view = await renderUi(gate('listen'));

    expect(view.getByTestId('tab-intro-listen-card', SHOWN)).toBeOnTheScreen();
  });

  it.each(TAB_INTRO_IDS)('renders the title of the %s tab', async (id) => {
    const view = await renderUi(gate(id));

    expect(view.getByText(translate(TAB_INTROS[id].titleKey), SHOWN)).toBeOnTheScreen();
  });
});
