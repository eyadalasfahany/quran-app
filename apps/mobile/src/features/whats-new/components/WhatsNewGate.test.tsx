import { act, fireEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Platform } from 'react-native';

import type { Announcement } from '@/core/api';
import { ThemeProvider } from '@/core/theme';

import { locales, renderUi } from '../../../../jest/render-ui';
import { useAppPopupStore } from '../store';
import { useWhatsNew } from '../use-whats-new';

import { WhatsNewGate } from './WhatsNewGate';

// The preset's Modal: these tests fire iOS's onDismiss themselves.
jest.mock('react-native/Libraries/Modal/Modal', () => jest.requireActual('@react-native/jest-preset/jest/mocks/Modal'));

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
}));

jest.mock('../use-whats-new', () => ({
  useWhatsNew: jest.fn(),
}));

// Draws each symbol as a plain view carrying its names, so the test can read which icon a row shows.
jest.mock('expo-symbols', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { View: NativeView } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    SymbolView: ({ name }: { name: unknown }) =>
      createElement(NativeView, { accessibilityHint: JSON.stringify(name), testID: 'symbol' }),
  };
});

const mockUseWhatsNew = useWhatsNew as jest.MockedFunction<typeof useWhatsNew>;
const mockPush = router.push as jest.Mock;

const SHOWN = { includeHiddenElements: true } as const;

type Item = Announcement['items'][number];

const TAFSIR: Item = {
  title: { ar: 'عنصر تجريبي ١', en: 'FIXTURE item 1' },
  body: { ar: 'سطر تجريبي ١', en: 'FIXTURE line 1' },
  destination: 'tafsir',
  verse_key: '1:2',
};
const SEERAH: Item = {
  title: { ar: 'عنصر تجريبي ٢', en: 'FIXTURE item 2' },
  body: { ar: 'سطر تجريبي ٢', en: 'FIXTURE line 2' },
  destination: 'seerah',
  verse_key: null,
};
const INFO_ONLY: Item = {
  title: { ar: 'عنصر تجريبي ٣', en: 'FIXTURE item 3' },
  body: { ar: 'سطر تجريبي ٣', en: 'FIXTURE line 3' },
  destination: 'none',
  verse_key: null,
};

function announcement(items: Item[] = [TAFSIR, SEERAH, INFO_ONLY]): Announcement {
  return {
    id: 1,
    title: { ar: 'إعلان تجريبي ١', en: 'FIXTURE announcement 1' },
    intro: { ar: 'مقدمة تجريبية ١', en: 'FIXTURE intro 1' },
    image_url: null,
    items,
  };
}

const label = (item: Item, locale: 'ar' | 'en' = 'en') => `${item.title[locale]}, ${item.body[locale]}`;

async function rerender(view: Awaited<ReturnType<typeof renderUi>>) {
  await act(async () => {
    await view.rerender(
      <ThemeProvider name="light">
        <WhatsNewGate />
      </ThemeProvider>,
    );
  });
}

describe('WhatsNewGate', () => {
  const close = jest.fn();

  afterEach(() => {
    jest.restoreAllMocks();
  });

  beforeEach(() => {
    close.mockReset();
    mockPush.mockReset();
    mockUseWhatsNew.mockReturnValue({ announcement: announcement(), close });
  });

  it('renders nothing when there is no announcement', async () => {
    mockUseWhatsNew.mockReturnValue({ announcement: null, close });
    const view = await renderUi(<WhatsNewGate />, { locale: 'en' });

    expect(view.queryByTestId('whats-new-dialog', SHOWN)).toBeNull();
  });

  it.each(locales)('shows the %s title, intro, rows and OK', async (locale) => {
    const view = await renderUi(<WhatsNewGate />, { locale });

    expect(view.getByText(announcement().title[locale], SHOWN)).toBeOnTheScreen();
    expect(view.getByText(announcement().intro![locale], SHOWN)).toBeOnTheScreen();
    expect(view.getAllByRole('button', SHOWN).map((button) => button.props.accessibilityLabel)).toEqual([
      label(TAFSIR, locale),
      label(SEERAH, locale),
      locale === 'ar' ? 'حسنًا' : 'OK',
    ]);
  });

  it("gives each row its destination's Menu icon", async () => {
    const view = await renderUi(<WhatsNewGate />, { locale: 'en' });

    const icons = view
      .getAllByTestId('symbol', SHOWN)
      .map((symbol) => JSON.parse(symbol.props.accessibilityHint as string) as { ios: string });
    // The header icon (no image), then each row's icon; the tappable rows end in a chevron.
    expect(icons.map((icon) => icon.ios)).toEqual(['sparkles', 'book', 'chevron.right', 'map', 'chevron.right', 'sparkles']);
  });

  it('makes a row with no destination, or one this app does not know, plain text', async () => {
    const unknown = { ...SEERAH, destination: 'future_thing' } as unknown as Item;
    mockUseWhatsNew.mockReturnValue({ announcement: announcement([unknown, INFO_ONLY]), close });
    const view = await renderUi(<WhatsNewGate />, { locale: 'en' });

    expect(view.getAllByRole('button', SHOWN).map((button) => button.props.accessibilityLabel)).toEqual(['OK']);
    expect(view.getByLabelText(label(unknown), SHOWN)).toBeOnTheScreen();
  });

  it.each(['ios', 'android'] as const)(
    "on %s, a row closes first and opens its route exactly once after the popup has hidden",
    async (os) => {
      jest.replaceProperty(Platform, 'OS', os);
      const view = await renderUi(<WhatsNewGate />, { locale: 'en' });
      const onDismiss = view.getByTestId('whats-new-dialog-modal', SHOWN).props.onDismiss as () => void;

      await fireEvent.press(view.getByRole('button', { name: label(SEERAH), ...SHOWN }));
      expect(close).toHaveBeenCalledTimes(1);
      expect(mockPush).not.toHaveBeenCalled();

      // The hook drops the announcement on close, so the popup hides.
      mockUseWhatsNew.mockReturnValue({ announcement: null, close });
      await rerender(view);
      if (os === 'ios') {
        expect(mockPush).not.toHaveBeenCalled();
        // iOS reports the end of the hide through the Modal's onDismiss.
        await act(async () => {
          onDismiss();
          onDismiss();
        });
      }

      expect(mockPush).toHaveBeenCalledTimes(1);
      expect(mockPush).toHaveBeenCalledWith('/seerah');
      expect(close.mock.invocationCallOrder[0]).toBeLessThan(mockPush.mock.invocationCallOrder[0]!);
    },
  );

  it('opens the verse route for a tafsir row', async () => {
    const view = await renderUi(<WhatsNewGate />, { locale: 'en' });
    const onDismiss = view.getByTestId('whats-new-dialog-modal', SHOWN).props.onDismiss as () => void;

    await fireEvent.press(view.getByRole('button', { name: label(TAFSIR), ...SHOWN }));
    await act(async () => {
      onDismiss();
    });
    expect(mockPush).toHaveBeenCalledWith('/tafsir/1:2');
  });

  it('flags the popup store while the dialog is on screen, and clears it on unmount', async () => {
    useAppPopupStore.getState().setWhatsNewVisible(false);
    const view = await renderUi(<WhatsNewGate />, { locale: 'en' });
    expect(useAppPopupStore.getState().whatsNewVisible).toBe(true);

    mockUseWhatsNew.mockReturnValue({ announcement: null, close });
    const onDismiss = view.getByTestId('whats-new-dialog-modal', SHOWN).props.onDismiss as () => void;
    await rerender(view);
    // Still closing: iOS would drop a pop-up opened now.
    expect(useAppPopupStore.getState().whatsNewVisible).toBe(true);
    await act(async () => {
      onDismiss();
    });
    expect(useAppPopupStore.getState().whatsNewVisible).toBe(false);

    mockUseWhatsNew.mockReturnValue({ announcement: announcement(), close });
    await rerender(view);
    expect(useAppPopupStore.getState().whatsNewVisible).toBe(true);

    await act(async () => {
      view.unmount();
    });
    expect(useAppPopupStore.getState().whatsNewVisible).toBe(false);
  });

  it('OK only closes, and opens nothing after the popup hides', async () => {
    const view = await renderUi(<WhatsNewGate />, { locale: 'en' });
    const onDismiss = view.getByTestId('whats-new-dialog-modal', SHOWN).props.onDismiss as () => void;

    await fireEvent.press(view.getByRole('button', { name: 'OK', ...SHOWN }));
    expect(close).toHaveBeenCalledTimes(1);
    await act(async () => {
      onDismiss();
    });
    expect(mockPush).not.toHaveBeenCalled();
  });
});
