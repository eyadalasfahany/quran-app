import { act, fireEvent } from '@testing-library/react-native';
import { Dimensions, I18nManager, Platform } from 'react-native';
import { FadeIn, SlideInDown, useReducedMotion } from 'react-native-reanimated';

import { useWindowClass } from '@/core/layout/useWindowClass';
import { ThemeProvider, themes } from '@/core/theme';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { IMAGE_TIMEOUT_MS, WhatsNewDialog, type WhatsNewItem } from './WhatsNewDialog';

// The preset's Modal: these tests fire iOS's onDismiss themselves.
jest.mock('react-native/Libraries/Modal/Modal', () => jest.requireActual('@react-native/jest-preset/jest/mocks/Modal'));

jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual<typeof import('react-native-reanimated')>('react-native-reanimated');
  // The mock is an ES module, so the default import (Animated) resolves.
  return {
    ...actual,
    __esModule: true,
    default: actual.default,
    useReducedMotion: jest.fn(() => false),
  };
});

// Draws the symbol as a plain view carrying its names, so the test can read which icon is shown.
jest.mock('expo-symbols', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { View: NativeView } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    SymbolView: ({ name }: { name: unknown }) =>
      createElement(NativeView, { accessibilityHint: JSON.stringify(name), testID: 'symbol' }),
  };
});

// The real window class by default; one test sets a class its window width alone can't reach.
jest.mock('@/core/layout/useWindowClass', () => {
  const actual = jest.requireActual<typeof import('@/core/layout/useWindowClass')>('@/core/layout/useWindowClass');
  return { ...actual, useWindowClass: jest.fn(actual.useWindowClass) };
});

const mockReduceMotion = useReducedMotion as unknown as jest.Mock;

const SHOWN = { includeHiddenElements: true } as const;
const IMAGE = 'https://audio.taybah-app.com/announcements/abc.webp';

const BOOK = { ios: 'book', android: 'menu_book' } as const;
const MAP = { ios: 'map', android: 'map' } as const;

const copy = {
  ar: {
    title: 'إعلان تجريبي ١',
    intro: 'مقدمة تجريبية ١',
    items: [
      { title: 'عنصر تجريبي ١', body: 'سطر تجريبي ١' },
      { title: 'عنصر تجريبي ٢', body: 'سطر تجريبي ٢' },
    ],
    ok: 'حسنًا',
    dialog: 'ما الجديد',
  },
  en: {
    title: 'FIXTURE announcement 1',
    intro: 'FIXTURE intro 1',
    items: [
      { title: 'FIXTURE item 1', body: 'FIXTURE line 1' },
      { title: 'FIXTURE item 2', body: 'FIXTURE line 2' },
    ],
    ok: 'OK',
    dialog: "What's new",
  },
} as const;

// The first item opens a screen; the second only informs.
function items(locale: 'ar' | 'en'): WhatsNewItem[] {
  const [first, second] = copy[locale].items;
  return [
    { ...first, href: '/tafsir/1:2', icon: BOOK },
    { ...second, href: null, icon: MAP },
  ];
}

const rowLabel = (locale: 'ar' | 'en', index: 0 | 1) =>
  `${copy[locale].items[index].title}, ${copy[locale].items[index].body}`;

type Props = Partial<React.ComponentProps<typeof WhatsNewDialog>>;

function dialog(props: Props = {}, locale: 'ar' | 'en' = 'en') {
  return (
    <WhatsNewDialog
      imageUrl={IMAGE}
      intro={copy[locale].intro}
      items={items(locale)}
      okLabel={copy[locale].ok}
      onItem={() => undefined}
      onOk={() => undefined}
      title={copy[locale].title}
      visible
      {...props}
    />
  );
}

describe('WhatsNewDialog', () => {
  beforeEach(() => {
    mockReduceMotion.mockReturnValue(false);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('renders the image, title, intro, the items and one OK button', async () => {
    const view = await renderUi(dialog(), { locale: 'en' });

    expect(view.getByText(copy.en.title, SHOWN)).toBeOnTheScreen();
    expect(view.getByText(copy.en.intro, SHOWN)).toBeOnTheScreen();
    expect(view.getByTestId('whats-new-dialog-image', SHOWN).props.source).toEqual({ uri: IMAGE });
    expect(view.queryByTestId('whats-new-dialog-icon', SHOWN)).toBeNull();
    expect(view.getByText(copy.en.items[0].title, SHOWN)).toBeOnTheScreen();
    expect(view.getByText(copy.en.items[1].body, SHOWN)).toBeOnTheScreen();
    expect(view.getByTestId('whats-new-dialog-items', SHOWN).props.role).toBe('list');
    expect(view.getByRole('button', { name: copy.en.ok, ...SHOWN })).toBeOnTheScreen();
  });

  it('leaves the intro out when there is none', async () => {
    const view = await renderUi(dialog({ intro: null }), { locale: 'en' });

    expect(view.queryByTestId('whats-new-dialog-intro', SHOWN)).toBeNull();
    expect(view.getByText(copy.en.title, SHOWN)).toBeOnTheScreen();
  });

  it('renders nothing when not visible', async () => {
    const view = await renderUi(dialog({ visible: false }), { locale: 'en' });

    expect(view.queryByText(copy.en.title, SHOWN)).toBeNull();
  });

  it('shows the generic icon in a brand circle when there is no image', async () => {
    const view = await renderUi(dialog({ imageUrl: null }), { locale: 'en' });

    expect(view.queryByTestId('whats-new-dialog-image', SHOWN)).toBeNull();
    expect(view.queryByTestId('whats-new-dialog-image-fade', SHOWN)).toBeNull();
    const icon = flatStyle(view.getByTestId('whats-new-dialog-icon', SHOWN).props.style);
    expect(icon.backgroundColor).toBe(themes.light.colors.brandSurface);
    expect(icon.width).toBe(64);
    // One generic icon for every announcement.
    // The header icon comes before the rows' icons.
    expect(JSON.parse(view.getAllByTestId('symbol', SHOWN)[0]!.props.accessibilityHint as string)).toEqual({
      ios: 'sparkles',
      android: 'auto_awesome',
    });
  });

  it('makes only a row with an href a button, with a chevron, and passes its index', async () => {
    const onItem = jest.fn();
    const view = await renderUi(dialog({ onItem }), { locale: 'en' });

    expect(view.getByTestId('whats-new-dialog-item-0-chevron', SHOWN)).toBeOnTheScreen();
    expect(view.queryByTestId('whats-new-dialog-item-1-chevron', SHOWN)).toBeNull();
    expect(view.queryByRole('button', { name: rowLabel('en', 1), ...SHOWN })).toBeNull();
    expect(view.getByLabelText(rowLabel('en', 1), SHOWN)).toBeOnTheScreen();

    await fireEvent.press(view.getByRole('button', { name: rowLabel('en', 0), ...SHOWN }));
    expect(onItem).toHaveBeenCalledWith(0);
  });

  it('draws a hairline between rows, not under the last one', async () => {
    const view = await renderUi(dialog(), { locale: 'en' });

    expect(flatStyle(view.getByTestId('whats-new-dialog-item-0', SHOWN).props.style).borderBottomWidth).toBeGreaterThan(0);
    expect(flatStyle(view.getByTestId('whats-new-dialog-item-1', SHOWN).props.style).borderBottomWidth).toBe(0);
  });

  it('calls onOk from OK, the scrim and Android back', async () => {
    const onOk = jest.fn();
    const onItem = jest.fn();
    const view = await renderUi(dialog({ onItem, onOk }), { locale: 'en' });

    await fireEvent.press(view.getByRole('button', { name: copy.en.ok, ...SHOWN }));
    await fireEvent.press(view.getByTestId('whats-new-dialog-scrim', SHOWN));
    await fireEvent(view.getByTestId('whats-new-dialog', SHOWN), 'requestClose');
    expect(onOk).toHaveBeenCalledTimes(3);
    expect(onItem).not.toHaveBeenCalled();
  });

  it('shows the icon when the image has not loaded after 3 s', async () => {
    jest.useFakeTimers();
    const view = await renderUi(dialog(), { locale: 'en' });

    await act(async () => {
      jest.advanceTimersByTime(IMAGE_TIMEOUT_MS - 1);
    });
    expect(view.getByTestId('whats-new-dialog-image', SHOWN)).toBeOnTheScreen();

    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    expect(IMAGE_TIMEOUT_MS).toBe(3000);
    expect(view.queryByTestId('whats-new-dialog-image', SHOWN)).toBeNull();
    expect(view.getByTestId('whats-new-dialog-icon', SHOWN)).toBeOnTheScreen();
    expect(view.getByRole('button', { name: copy.en.ok, ...SHOWN })).toBeOnTheScreen();
  });

  it('keeps the image once it has loaded', async () => {
    jest.useFakeTimers();
    const view = await renderUi(dialog(), { locale: 'en' });

    const image = view.getByTestId('whats-new-dialog-image', SHOWN);
    await act(async () => {
      image.props.onLoad();
    });
    await act(async () => {
      jest.advanceTimersByTime(IMAGE_TIMEOUT_MS * 2);
    });
    expect(view.getByTestId('whats-new-dialog-image', SHOWN)).toBeOnTheScreen();
  });

  it('shows the icon when the image fails to load', async () => {
    const view = await renderUi(dialog(), { locale: 'en' });

    await act(async () => {
      view.getByTestId('whats-new-dialog-image', SHOWN).props.onError();
    });
    expect(view.queryByTestId('whats-new-dialog-image', SHOWN)).toBeNull();
    expect(view.getByTestId('whats-new-dialog-icon', SHOWN)).toBeOnTheScreen();
  });

  it.each(locales)('renders in %s with the reading direction, its rows in order and its own OK', async (locale) => {
    const view = await renderUi(dialog({}, locale), { locale });

    expect(I18nManager.isRTL).toBe(locale === 'ar');
    expect(view.getByText(copy[locale].title, SHOWN)).toBeOnTheScreen();
    // The tappable row first, then OK on the card.
    expect(view.getAllByRole('button', SHOWN).map((button) => button.props.accessibilityLabel)).toEqual([
      rowLabel(locale, 0),
      copy[locale].ok,
    ]);
  });

  it('labels the dialog, its title, its image and its buttons for screen readers', async () => {
    const view = await renderUi(dialog(), { locale: 'en' });

    const card = view.getByTestId('whats-new-dialog-card', SHOWN);
    expect(card.props.role).toBe('dialog');
    expect(card.props.accessibilityLabel).toBe(copy.en.dialog);
    expect(card.props.accessibilityViewIsModal).toBe(true);
    expect(view.getByTestId('whats-new-dialog-title', SHOWN).props.accessibilityRole).toBe('header');
    expect(view.getByTestId('whats-new-dialog-image', SHOWN).props.accessibilityLabel).toBe('Image of the new feature');
    for (const name of [rowLabel('en', 0), copy.en.ok]) {
      expect(flatStyle(view.getByRole('button', { name, ...SHOWN }).props.style).minHeight).toBeGreaterThanOrEqual(44);
    }
  });

  it('slides the card up, and only fades it under Reduce Motion', async () => {
    const sliding = await renderUi(dialog(), { locale: 'en' });
    expect(sliding.getByTestId('whats-new-dialog-card', SHOWN).props.entering).toBeInstanceOf(SlideInDown);
    await sliding.unmount();

    mockReduceMotion.mockReturnValue(true);
    const fading = await renderUi(dialog(), { locale: 'en' });
    expect(fading.getByTestId('whats-new-dialog-card', SHOWN).props.entering).toBeInstanceOf(FadeIn);
  });

  it('matches the frame: 28 pt card radius, edge-to-edge 16:9 image with a fade, brand OK button', async () => {
    const view = await renderUi(dialog(), { locale: 'en' });

    const card = flatStyle(view.getByTestId('whats-new-dialog-card', SHOWN).props.style);
    expect(card.borderRadius).toBe(28);
    // No card padding: the image starts at the card's top edge and spans its full width.
    expect(card.padding).toBeUndefined();
    const image = flatStyle(view.getByTestId('whats-new-dialog-image', SHOWN).props.style);
    expect(image.aspectRatio).toBe(16 / 9);
    expect(image.width).toBe('100%');
    expect(image.borderRadius).toBeUndefined();
    expect(view.getByTestId('whats-new-dialog-image-fade', SHOWN)).toBeOnTheScreen();
    expect(flatStyle(view.getByRole('button', { name: copy.en.ok, ...SHOWN }).props.style).backgroundColor).toBe(
      themes.light.colors.brand,
    );
  });

  describe('card width', () => {
    const cardWidthAt = async (width: number, height: number) => {
      const window = Dimensions.get('window');
      Dimensions.set({ screen: { ...window, height, width }, window: { ...window, height, width } });
      try {
        const view = await renderUi(dialog(), { locale: 'en' });
        return flatStyle(view.getByTestId('whats-new-dialog-card', SHOWN).props.style).width;
      } finally {
        Dimensions.set({ screen: window, window });
      }
    };

    it('is 340 in a compact window (WhatsNew)', async () => {
      expect(await cardWidthAt(390, 844)).toBe(340);
    });

    it('is 480 in a medium window (WhatsNewExpanded)', async () => {
      expect(await cardWidthAt(700, 1000)).toBe(480);
    });

    it('is 480 in an expanded window (WhatsNewExpanded)', async () => {
      expect(await cardWidthAt(1194, 834)).toBe(480);
    });

    it('keeps 24 pt clear on each side of a medium window narrower than the card', async () => {
      const actual = jest.requireActual<typeof import('@/core/layout/useWindowClass')>('@/core/layout/useWindowClass');
      jest.mocked(useWindowClass).mockReturnValue('medium');
      try {
        expect(await cardWidthAt(500, 900)).toBe(500 - 48);
      } finally {
        jest.mocked(useWindowClass).mockImplementation(actual.useWindowClass);
      }
    });
  });

  it('caps the card to a short window and scrolls the image, text and items, keeping OK on the card', async () => {
    const window = Dimensions.get('window');
    Dimensions.set({ screen: { ...window, height: 402, width: 874 }, window: { ...window, height: 402, width: 874 } });
    try {
      const view = await renderUi(dialog(), { locale: 'en' });

      expect(flatStyle(view.getByTestId('whats-new-dialog-card', SHOWN).props.style).maxHeight).toBe(402 - 48);
      const content = view.getByTestId('whats-new-dialog-content', SHOWN);
      expect(content).toContainElement(view.getByTestId('whats-new-dialog-image', SHOWN));
      expect(content).toContainElement(view.getByTestId('whats-new-dialog-items', SHOWN));
      expect(content).not.toContainElement(view.getByRole('button', { name: copy.en.ok, ...SHOWN }));
    } finally {
      Dimensions.set({ screen: window, window });
    }
  });

  it('reports the end of the hide through the Modal onDismiss on iOS', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    const onHidden = jest.fn();
    const view = await renderUi(dialog({ onHidden }), { locale: 'en' });

    expect(view.getByTestId('whats-new-dialog-modal', SHOWN).props.onDismiss).toBe(onHidden);
    await act(async () => {
      await view.rerender(<ThemeProvider name="light">{dialog({ onHidden, visible: false })}</ThemeProvider>);
    });
    // iOS waits for the Modal's own dismiss.
    expect(onHidden).not.toHaveBeenCalled();
  });

  it('reports the hide at once on Android, once, and not on first render', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const onHidden = jest.fn();
    const hidden = await renderUi(dialog({ onHidden, visible: false }), { locale: 'en' });
    expect(onHidden).not.toHaveBeenCalled();
    await hidden.unmount();

    const view = await renderUi(dialog({ onHidden }), { locale: 'en' });
    await act(async () => {
      await view.rerender(<ThemeProvider name="light">{dialog({ onHidden, visible: false })}</ThemeProvider>);
    });
    await act(async () => {
      await view.rerender(<ThemeProvider name="light">{dialog({ onHidden, visible: false })}</ThemeProvider>);
    });
    expect(onHidden).toHaveBeenCalledTimes(1);
  });

  it('uses theme colours only', () => {
    expect(featureComponentLiterals('features/whats-new/components/WhatsNewDialog.tsx')).toEqual([]);
  });
});
