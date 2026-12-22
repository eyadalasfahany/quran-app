import { fireEvent, within } from '@testing-library/react-native';
import { Dimensions, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { locales, renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import type { BadgeDef, BadgeTier } from '../data/catalog-types';
import type { BadgeView, Celebration } from '../state/contract';
import { shareBadge } from '../share';

import { BadgeEarnedDialog } from './BadgeEarnedDialog';

jest.mock('expo-file-system', () => jest.requireActual<typeof import('@/core/cache/cache-fake-file-system')>('@/core/cache/cache-fake-file-system'));
jest.mock('expo-haptics', () => ({
  notificationAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: 'success' },
}));
jest.mock('../share', () => ({ shareBadge: jest.fn() }));

// The safe-area insets are read from a mutable value, so a test can give the sheet a home-indicator inset.
const mockInsets = { bottom: 0, left: 0, right: 0, top: 47 };
jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return { ...actual, useSafeAreaInsets: () => mockInsets };
});

/** A badge as the screens see it: an earned def with its own title text (the surah name is the title's text). */
function earned(id: string, tier: BadgeTier, name: string, titleKey = 'rewards.families.surah.title'): BadgeView {
  const def: BadgeDef = {
    id,
    family: 'surah',
    art: 'surah',
    tier,
    rule: { kind: 'pages-range', from: 1, to: 2 },
    text: { titleKey, descriptionKey: 'rewards.families.surah.description', name },
  };
  return { def, state: 'earned', progress: { value: 1, target: 1 } as never, earnedAt: 1 };
}

const ONE: Celebration = { kind: 'badges', badges: [earned('surah-fatiha', 'gold', 'الفاتحة')] };
const TWELVE: Celebration = {
  kind: 'badges',
  badges: Array.from({ length: 12 }, (_, index) => earned(`surah-${index}`, index % 2 ? 'silver' : 'gold', `${index}`)),
};

const SHOWN = { includeHiddenElements: true } as const;

function flatPaddingBottom(node: { props: Record<string, unknown> }): number {
  const style = StyleSheet.flatten(node.props.style as StyleProp<ViewStyle>) as { paddingBottom?: number };
  return style.paddingBottom ?? Number.NaN;
}

describe('BadgeEarnedDialog', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockInsets.bottom = 0;
  });

  it('stays below the status bar however long the list is', async () => {
    const view = await renderUi(<BadgeEarnedDialog celebration={TWELVE} onClose={jest.fn()} testID="earned" visible />);
    const style = StyleSheet.flatten(view.getByTestId('earned-sheet', SHOWN).props.style as StyleProp<ViewStyle>);
    expect(style?.maxHeight).toBe(Dimensions.get('window').height - mockInsets.top - 16);
  });

  it('lists all twelve badges of a batch inside the scrolling body, with the buttons outside it', async () => {
    const view = await renderUi(<BadgeEarnedDialog celebration={TWELVE} onClose={jest.fn()} testID="earned" visible />);

    const body = view.getByTestId('earned-body', SHOWN);
    for (let index = 1; index < 12; index += 1) {
      expect(within(body).getByLabelText(`سورة ${index}`)).toBeOnTheScreen();
    }
    expect(within(body).queryByTestId('earned-ok', SHOWN)).toBeNull();
    expect(view.getByTestId('earned-ok', SHOWN)).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'مشاركة' })).toBeOnTheScreen();
  });

  it('keeps the frame’s 40 pt bottom padding, or the home-indicator inset plus 16 pt when that is larger', async () => {
    const view = await renderUi(<BadgeEarnedDialog celebration={ONE} onClose={jest.fn()} testID="earned" visible />);
    expect(flatPaddingBottom(view.getByTestId('earned-sheet', SHOWN))).toBe(40);

    mockInsets.bottom = 34;
    const inset = await renderUi(<BadgeEarnedDialog celebration={ONE} onClose={jest.fn()} testID="earned" visible />);
    expect(flatPaddingBottom(inset.getByTestId('earned-sheet', SHOWN))).toBe(50);
  });

  it('uses the shared grabber and the badge tier dots', async () => {
    const view = await renderUi(<BadgeEarnedDialog celebration={ONE} onClose={jest.fn()} testID="earned" visible />);

    expect(view.getByTestId('earned-pips', SHOWN)).toBeTruthy();
    // A gold badge lights three of the four dots.
    expect(view.getAllByTestId('earned-pips-on', SHOWN)).toHaveLength(3);
    expect(view.getAllByTestId('earned-pips-off', SHOWN)).toHaveLength(1);
  });

  it('names the tier and shows the first badge title and its one line', async () => {
    const view = await renderUi(<BadgeEarnedDialog celebration={ONE} onClose={jest.fn()} visible />);

    expect(view.getByText('وسام ذهبي جديد')).toBeOnTheScreen();
    expect(view.getByRole('header', { name: 'سورة الفاتحة' })).toBeOnTheScreen();
    expect(view.getByText('اقرأ جميع صفحات هذه السورة')).toBeOnTheScreen();
  });

  it('lists every other badge of a batch: none is left out and none replaces another', async () => {
    const view = await renderUi(<BadgeEarnedDialog celebration={TWELVE} onClose={jest.fn()} testID="earned" visible />);

    expect(view.getByRole('header', { name: 'سورة 0' })).toBeOnTheScreen();
    for (let index = 1; index < 12; index += 1) {
      expect(view.getByLabelText(`سورة ${index}`)).toBeOnTheScreen();
    }
    expect(view.getByText('و١١ وسامًا آخر')).toBeOnTheScreen();
  });

  it('counts the other badges with the plural form, in Arabic numerals', async () => {
    const view = await renderUi(
      <BadgeEarnedDialog celebration={{ kind: 'badges', badges: TWELVE.kind === 'badges' ? TWELVE.badges.slice(0, 3) : [] }} onClose={jest.fn()} visible />,
    );

    expect(view.getByText('ووسامان آخران')).toBeOnTheScreen();
  });

  it('announces the title once: the medal and the pips are decorative', async () => {
    const view = await renderUi(<BadgeEarnedDialog celebration={TWELVE} onClose={jest.fn()} testID="earned" visible />);

    expect(view.getAllByRole('header')).toHaveLength(1);
    expect(view.getByTestId('earned-medal', SHOWN)).toBeTruthy();
    expect(view.queryByRole('image')).toBeNull();
  });

  it('closes with «حسنًا»', async () => {
    const onClose = jest.fn();
    const view = await renderUi(<BadgeEarnedDialog celebration={ONE} onClose={onClose} testID="earned" visible />);

    fireEvent.press(view.getByRole('button', { name: 'حسنًا' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes when the scrim is tapped', async () => {
    const onClose = jest.fn();
    const view = await renderUi(<BadgeEarnedDialog celebration={ONE} onClose={onClose} testID="earned" visible />);

    // The sheet is a modal view, so the scrim beside it counts as hidden to the reader; the test reaches it anyway.
    fireEvent.press(view.getByTestId('earned-scrim', SHOWN));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shares the first badge title with «مشاركة»', async () => {
    const view = await renderUi(<BadgeEarnedDialog celebration={TWELVE} onClose={jest.fn()} testID="earned" visible />);

    fireEvent.press(view.getByRole('button', { name: 'مشاركة' }));

    expect(shareBadge).toHaveBeenCalledWith('سورة 0');
    expect(shareBadge).toHaveBeenCalledTimes(1);
  });

  it('shows the backfill summary as a count, with no medal', async () => {
    const view = await renderUi(
      <BadgeEarnedDialog celebration={{ kind: 'backfill', count: 12 }} onClose={jest.fn()} testID="earned" visible />,
    );

    expect(view.getByRole('header', { name: 'حصلت على ١٢ وسامًا سابقًا' })).toBeOnTheScreen();
    expect(view.queryByTestId('earned-medal', SHOWN)).toBeNull();
    expect(view.queryByRole('button', { name: 'مشاركة' })).toBeNull();
  });

  it('draws nothing when hidden', async () => {
    const view = await renderUi(<BadgeEarnedDialog celebration={null} onClose={jest.fn()} testID="earned" visible={false} />);

    expect(view.queryByText('حسنًا')).toBeNull();
  });

  it.each(locales)('renders in %s', async (locale) => {
    const view = await renderUi(<BadgeEarnedDialog celebration={TWELVE} onClose={jest.fn()} testID="earned" visible />, { locale });

    expect(view.getByTestId('earned-ok')).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/rewards/components/BadgeEarnedDialog.tsx')).toEqual([]);
  });
});
