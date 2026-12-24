import { act, fireEvent, waitFor, screen } from '@testing-library/react-native';
import { Dimensions, I18nManager, Platform, Text } from 'react-native';
import { FadeIn, SlideInDown, useReducedMotion } from 'react-native-reanimated';

import { useWidthClass } from '@/core/layout/useWindowClass';
import { ThemeProvider, themes } from '@/core/theme';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { TabIntroSheet } from './TabIntroSheet';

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

// Draws each symbol as a plain view carrying its names, so the test can read which icon is shown.
jest.mock('expo-symbols', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { View: NativeView } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    SymbolView: ({ name }: { name: unknown }) =>
      createElement(NativeView, { accessibilityHint: JSON.stringify(name), testID: 'symbol' }),
  };
});

// The real width class by default; the tests that pick compact or wide set it themselves.
jest.mock('@/core/layout/useWindowClass', () => {
  const actual = jest.requireActual<typeof import('@/core/layout/useWindowClass')>('@/core/layout/useWindowClass');
  return { ...actual, useWidthClass: jest.fn(actual.useWidthClass) };
});

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }),
}));

const actualUseWidthClass = jest.requireActual<typeof import('@/core/layout/useWindowClass')>(
  '@/core/layout/useWindowClass',
).useWidthClass;
const mockReduceMotion = useReducedMotion as unknown as jest.Mock;
const mockWidthClass = useWidthClass as unknown as jest.Mock;
const SHOWN = { includeHiddenElements: true } as const;

const HOME = { ios: 'house', android: 'home' } as const;
const BOOK = { ios: 'book', android: 'menu_book' } as const;
const MAP = { ios: 'map', android: 'map' } as const;
const SEARCH = { ios: 'magnifyingglass', android: 'search' } as const;

const copy = {
  ar: {
    title: 'عنوان تجريبي ١',
    line: 'سطر تجريبي ١',
    rows: [
      { title: 'صف تجريبي ١', line: 'تفصيل تجريبي ١' },
      { title: 'صف تجريبي ٢', line: 'تفصيل تجريبي ٢' },
      { title: 'صف تجريبي ٣', line: 'تفصيل تجريبي ٣' },
    ],
    ok: 'حسنًا',
  },
  en: {
    title: 'FIXTURE title 1',
    line: 'FIXTURE line 1',
    rows: [
      { title: 'FIXTURE row 1', line: 'FIXTURE detail 1' },
      { title: 'FIXTURE row 2', line: 'FIXTURE detail 2' },
      { title: 'FIXTURE row 3', line: 'FIXTURE detail 3' },
    ],
    ok: 'OK',
  },
} as const;

function rows(locale: 'ar' | 'en') {
  return [
    { ...copy[locale].rows[0], icon: BOOK, tone: 'green' as const },
    { ...copy[locale].rows[1], icon: MAP, tone: 'blue' as const },
    { ...copy[locale].rows[2], icon: SEARCH, tone: 'neutral' as const },
  ];
}

type Props = Partial<React.ComponentProps<typeof TabIntroSheet>>;

function sheet(props: Props = {}, locale: 'ar' | 'en' = 'en') {
  return (
    <TabIntroSheet
      icon={HOME}
      line={copy[locale].line}
      okLabel={copy[locale].ok}
      onDismiss={() => undefined}
      rows={rows(locale)}
      title={copy[locale].title}
      visible
      {...props}
    />
  );
}

describe('TabIntroSheet', () => {
  beforeEach(() => {
    mockReduceMotion.mockReturnValue(false);
    mockWidthClass.mockImplementation(actualUseWidthClass);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('renders nothing when not visible', async () => {
    const view = await renderUi(sheet({ visible: false }), { locale: 'en' });

    expect(view.queryByText(copy.en.title, SHOWN)).toBeNull();
    expect(view.queryByTestId('tab-intro-sheet-card', SHOWN)).toBeNull();
  });

  it('shows the title, the line and the three rows with their icons', async () => {
    const view = await renderUi(sheet(), { locale: 'en' });

    expect(view.getByText(copy.en.title, SHOWN)).toBeOnTheScreen();
    expect(view.getByText(copy.en.line, SHOWN)).toBeOnTheScreen();
    copy.en.rows.forEach((row, index) => {
      expect(view.getByTestId(`tab-intro-sheet-row-${index}`, SHOWN)).toBeOnTheScreen();
      expect(view.getByText(row.title, SHOWN)).toBeOnTheScreen();
      expect(view.getByText(row.line, SHOWN)).toBeOnTheScreen();
    });
    const hints = view
      .getAllByTestId('symbol', SHOWN)
      .map((symbol) => JSON.parse(symbol.props.accessibilityHint as string));
    expect(hints).toEqual([HOME, BOOK, MAP, SEARCH]);
  });

  it('calls onDismiss once from the OK button', async () => {
    const onDismiss = jest.fn();
    const view = await renderUi(sheet({ onDismiss }), { locale: 'en' });

    await fireEvent.press(view.getByTestId('tab-intro-sheet-ok', SHOWN));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('calls onDismiss from a tap on the scrim', async () => {
    mockWidthClass.mockReturnValue('medium');
    const onDismiss = jest.fn();
    const view = await renderUi(sheet({ onDismiss }), { locale: 'en' });

    await fireEvent.press(view.getByTestId('tab-intro-sheet-scrim', SHOWN));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('slides a compact sheet away from the scrim, then calls onDismiss', async () => {
    mockWidthClass.mockReturnValue('compact');
    const onDismiss = jest.fn();
    const view = await renderUi(sheet({ onDismiss }), { locale: 'en' });

    await fireEvent.press(view.getByTestId('sheet-backdrop', SHOWN));
    await waitFor(() => expect(onDismiss).toHaveBeenCalledTimes(1));
  });

  it('calls onDismiss from Android back (onRequestClose)', async () => {
    const onDismiss = jest.fn();
    const view = await renderUi(sheet({ onDismiss }), { locale: 'en' });

    await fireEvent(view.getByTestId('tab-intro-sheet-modal', SHOWN), 'requestClose');
    await waitFor(() => expect(onDismiss).toHaveBeenCalledTimes(1));
  });

  it('is a labelled dialog whose title is a header, and whose scrim is labelled OK', async () => {
    mockWidthClass.mockReturnValue('medium');
    const view = await renderUi(sheet(), { locale: 'en' });

    const card = view.getByTestId('tab-intro-sheet-card', SHOWN);
    expect(card.props.role).toBe('dialog');
    expect(card.props.accessibilityViewIsModal).toBe(true);
    expect(card.props.accessibilityLabel).toBe(copy.en.title);
    expect(view.getByTestId('tab-intro-sheet-title', SHOWN).props.accessibilityRole).toBe('header');
    expect(view.getByTestId('tab-intro-sheet-scrim', SHOWN).props.accessibilityLabel).toBe(copy.en.ok);
  });

  it('shows the grabber in a compact window, a bottom sheet with no top border', async () => {
    mockWidthClass.mockReturnValue('compact');
    const view = await renderUi(sheet(), { locale: 'en' });

    expect(view.getByTestId('tab-intro-sheet-grabber', SHOWN)).toBeOnTheScreen();
    expect(view.getByTestId('tab-intro-sheet-grabber-area', SHOWN).props.accessibilityRole).toBe('button');
    const card = flatStyle(view.getByTestId('tab-intro-sheet-card', SHOWN).props.style);
    expect(card.borderTopLeftRadius).toBe(28);
    expect(card.borderTopRightRadius).toBe(28);
    expect(card.borderTopWidth).toBeUndefined();
    expect(card.backgroundColor).toBe(themes.light.colors.surfaceRaised);
  });

  it('pads the wide card 24 pt above and below, as it has no grabber', async () => {
    mockWidthClass.mockReturnValue('expanded');
    const view = await renderUi(sheet(), { locale: 'en' });

    expect(flatStyle(view.getByTestId('tab-intro-sheet-card', SHOWN).props.style)).toMatchObject({
      paddingHorizontal: 20,
      paddingVertical: 24,
    });
  });

  it('puts a v2 icon tile beside the title in the header', async () => {
    const view = await renderUi(sheet(), { locale: 'en' });

    expect(view.getByTestId('v2-icon-tile', SHOWN)).toBeOnTheScreen();
    expect(view.getByTestId('tab-intro-sheet-title', SHOWN).props.accessibilityRole).toBe('header');
  });

  it('keeps the rows in a list with a hairline divider between each pair', async () => {
    const view = await renderUi(sheet(), { locale: 'en' });

    expect(view.getByTestId('tab-intro-sheet-rows', SHOWN).props.role).toBe('list');
    expect(view.getAllByTestId('v2-list-divider', SHOWN)).toHaveLength(2);
  });

  it('draws the ok button as a full-width pill with its label and no chevron', async () => {
    const onDismiss = jest.fn();
    const view = await renderUi(sheet({ onDismiss }), { locale: 'en' });

    const button = view.getByTestId('tab-intro-sheet-ok', SHOWN);
    expect(button.props.accessibilityRole).toBe('button');
    expect(button.props.accessibilityLabel).toBe(copy.en.ok);
    expect(flatStyle(button.props.style).minHeight).toBe(52);
    expect(view.queryByTestId('tab-intro-sheet-ok-chevron', SHOWN)).toBeNull();
    await fireEvent.press(button);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('hides the grabber in a wide window, a centred card with all corners rounded', async () => {
    mockWidthClass.mockReturnValue('medium');
    const view = await renderUi(sheet(), { locale: 'en' });

    expect(view.queryByTestId('tab-intro-sheet-grabber', SHOWN)).toBeNull();
    const card = flatStyle(view.getByTestId('tab-intro-sheet-card', SHOWN).props.style);
    expect(card.borderRadius).toBe(28);
    expect(card.borderTopLeftRadius).toBeUndefined();
  });

  it('is 480 wide in a wide window, and 24 pt clear of a narrower one', async () => {
    const window = Dimensions.get('window');
    const widthAt = async (width: number) => {
      Dimensions.set({ screen: { ...window, width }, window: { ...window, width } });
      try {
        mockWidthClass.mockReturnValue('medium');
        const view = await renderUi(sheet(), { locale: 'en' });
        return flatStyle(view.getByTestId('tab-intro-sheet-card', SHOWN).props.style).width;
      } finally {
        Dimensions.set({ screen: window, window });
      }
    };

    expect(await widthAt(1194)).toBe(480);
    expect(await widthAt(500)).toBe(500 - 48);
  });

  it('slides the card up, and only fades it under Reduce Motion', async () => {
    mockWidthClass.mockReturnValue('medium');
    const sliding = await renderUi(sheet(), { locale: 'en' });
    expect(sliding.getByTestId('tab-intro-sheet-card', SHOWN).props.entering).toBeInstanceOf(SlideInDown);
    await sliding.unmount();

    mockReduceMotion.mockReturnValue(true);
    const fading = await renderUi(sheet(), { locale: 'en' });
    expect(fading.getByTestId('tab-intro-sheet-card', SHOWN).props.entering).toBeInstanceOf(FadeIn);
    expect(fading.getByText(copy.en.title, SHOWN)).toBeOnTheScreen();
  });

  it('reports the end of the hide through the Modal onDismiss on iOS', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    // Only once the Modal has gone: iOS drops a pop-up opened before that.
    const modalUp: boolean[] = [];
    const onHidden = jest.fn(() => modalUp.push(screen.queryByTestId('tab-intro-sheet-modal', SHOWN) !== null));
    const view = await renderUi(sheet({ onHidden }), { locale: 'en' });
    expect(onHidden).not.toHaveBeenCalled();

    await view.rerender(<ThemeProvider name="light">{sheet({ onHidden, visible: false })}</ThemeProvider>);
    await waitFor(() => expect(onHidden).toHaveBeenCalledTimes(1));
    expect(modalUp).toEqual([false]);
  });

  it('reports the hide at once on Android, once, and not on first render', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const onHidden = jest.fn();
    const hidden = await renderUi(sheet({ onHidden, visible: false }), { locale: 'en' });
    expect(onHidden).not.toHaveBeenCalled();
    await hidden.unmount();

    const view = await renderUi(sheet({ onHidden }), { locale: 'en' });
    await act(async () => {
      await view.rerender(<ThemeProvider name="light">{sheet({ onHidden, visible: false })}</ThemeProvider>);
    });
    await act(async () => {
      await view.rerender(<ThemeProvider name="light">{sheet({ onHidden, visible: false })}</ThemeProvider>);
    });
    await waitFor(() => expect(onHidden).toHaveBeenCalledTimes(1));
  });

  it.each(locales)('renders in %s with the reading direction and its own OK', async (locale) => {
    const onDismiss = jest.fn();
    const view = await renderUi(sheet({ onDismiss }, locale), { locale });

    expect(I18nManager.isRTL).toBe(locale === 'ar');
    expect(view.getByText(copy[locale].title, SHOWN)).toBeOnTheScreen();
    expect(view.getByText(copy[locale].rows[2].title, SHOWN)).toBeOnTheScreen();
    expect(view.getByTestId('tab-intro-sheet-ok', SHOWN).props.accessibilityLabel).toBe(copy[locale].ok);
    await fireEvent.press(view.getByTestId('tab-intro-sheet-ok', SHOWN));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('uses theme colours only', () => {
    expect(featureComponentLiterals('features/onboarding/components/TabIntroSheet.tsx')).toEqual([]);
  });
});

describe('TabIntroSheet slot and optional line', () => {
  it('draws the slot between the line and the rows, and no line when none is given', async () => {
    await renderUi(
      <TabIntroSheet
        icon={{ ios: 'questionmark.circle', android: 'help' }}
        okLabel="حسنًا"
        onDismiss={jest.fn()}
        rows={[]}
        slot={<Text testID="intro-slot">slot</Text>}
        title="كيف نلعب؟"
        visible
      />,
    );
    expect(screen.getByTestId('intro-slot')).toBeTruthy();
    expect(screen.queryByTestId('tab-intro-sheet-line')).toBeNull();
  });
});
