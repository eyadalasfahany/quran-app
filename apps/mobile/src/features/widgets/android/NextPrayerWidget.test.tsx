import { NextPrayerWidget } from './NextPrayerWidget';
import { widgetContext } from './context';
import { fullSnapshot } from '../snapshot/test-fixtures';
import { formatPlaybackClock, prayerClock } from '@/core/i18n/clock';
import { cardRootFill, hasArabicIndicNumerals, startAlignedFullWidthLabels, styleOf, textsOf, walk } from './test-tree';

const now = new Date(2026, 10, 2, 12, 0);
const ctx = (locale: 'ar' | 'en' = 'en', mode: 'light' | 'dark' = 'light', snapshot = fullSnapshot({ locale })) =>
  widgetContext({ mode, now, scheme: 'taybah', snapshot });

function textStyle(tree: ReturnType<typeof NextPrayerWidget>, text: string) {
  const element = walk(tree).find((node) => node.props.text === text);
  expect(element).toBeDefined();
  return styleOf(element!);
}

describe('NextPrayerWidget', () => {
  it('shows the next prayer name, time chip, dots, remaining band and duration from the snapshot', () => {
    const context = ctx();
    const tree = NextPrayerWidget(context);
    const snapshot = fullSnapshot();
    const stateAt = snapshot.prayer.entries.find((entry) => entry.at > now.getTime())!;
    const remaining = formatPlaybackClock(stateAt.at - now.getTime(), 'en');

    expect(textsOf(tree)).toEqual(
      expect.arrayContaining(['PRAYER asr', 'LABEL nextPrayer', 'LABEL remaining', remaining]),
    );
    expect(textsOf(tree)).not.toContain('PLACE');

    const dots = walk(tree).filter((node) => {
      const style = styleOf(node);
      return style.width === 8 && style.height === 8;
    });
    expect(dots).toHaveLength(5);
  });

  it('opens the prayer screen on tap and labels the card for TalkBack', () => {
    const context = ctx();
    const snapshot = fullSnapshot();
    const stateAt = snapshot.prayer.entries.find((entry) => entry.at > now.getTime())!;
    const remaining = formatPlaybackClock(stateAt.at - now.getTime(), 'en');
    const root = NextPrayerWidget(context) as { props: Record<string, unknown> };
    expect(root.props.clickAction).toBe('OPEN_URI');
    expect(root.props.clickActionData).toEqual({ uri: 'taybah://salah' });
    const time = prayerClock(new Date(stateAt.at), 'en');
    expect(root.props.accessibilityLabel).toBe(`LABEL nextPrayer: PRAYER asr ${time}, LABEL remaining ${remaining}`);
  });

  it('uses onBrandSurface in the time chip and remaining numerals', () => {
    const context = ctx('en', 'light');
    const tree = NextPrayerWidget(context);
    const snapshot = fullSnapshot();
    const stateAt = snapshot.prayer.entries.find((entry) => entry.at > now.getTime())!;
    const time = prayerClock(new Date(stateAt.at), 'en');
    const remaining = formatPlaybackClock(stateAt.at - now.getTime(), 'en');
    const { palette } = context;

    expect(textStyle(tree, time).color).toBe(palette.onBrandSurface);
    expect(textStyle(tree, remaining).color).toBe(palette.onBrandSurface);
  });

  it('distributes the face with space-between and start-aligned labels in Arabic and English', () => {
    for (const locale of ['ar', 'en'] as const) {
      const tree = NextPrayerWidget(ctx(locale));
      const body = walk(tree).find((node) => styleOf(node).justifyContent === 'space-between');
      expect(body).toBeDefined();
      expect(startAlignedFullWidthLabels(tree, locale === 'ar')).toBe(true);
    }
  });

  it('shows the stale state and no time once every stored instant has passed', () => {
    const late = new Date(2026, 11, 20, 12, 0);
    const tree = NextPrayerWidget({ ...ctx(), now: late });
    expect(textsOf(tree)).toEqual(['LABEL nextPrayer', 'LABEL stale']);
  });

  it('asks for a location when the snapshot has no instants', () => {
    const snapshot = fullSnapshot({ prayer: { entries: [], place: null, validUntil: null } });
    expect(textsOf(NextPrayerWidget(ctx('en', 'light', snapshot)))).toContain('LABEL noLocation');
  });

  it('uses brandSurface in light and dark modes', () => {
    const { palette } = ctx('en', 'light');
    expect(cardRootFill(NextPrayerWidget(ctx('en', 'light')))).toBe(palette.brandSurface);
    expect(cardRootFill(NextPrayerWidget(ctx('en', 'dark')))).toBe(palette.brandSurface);
  });

  it('fills home cards with brandSurface and an onBrand motif watermark', () => {
    const context = ctx('en', 'light');
    const tree = NextPrayerWidget(context);
    const { palette } = context;
    const root = walk(tree)[0]!;
    expect(styleOf(root).backgroundColor).toBe(palette.brandSurface);
    expect(cardRootFill(tree)).toBe(palette.brandSurface);
    expect(walk(tree).some((node) => typeof node.props.svg === 'string')).toBe(true);
  });

  it.each([
    ['en', 0],
    ['ar', -1],
  ] as const)('puts the time chip at the reading start of its row in %s', (locale, index) => {
    const timeRow = walk(NextPrayerWidget(ctx(locale))).find(
      (node) =>
        styleOf(node).flexDirection === 'row' &&
        (node.props.children as unknown[] | undefined)?.length === 3,
    );
    expect(timeRow).toBeDefined();
    const kids = timeRow!.props.children as { props: { style?: { borderRadius?: number } } }[];
    expect(kids.at(index)?.props.style?.borderRadius).toBeDefined();
  });

  it('uses Arabic-Indic digits in the prayer time and remaining in Arabic', () => {
    expect(hasArabicIndicNumerals(NextPrayerWidget(ctx('ar')))).toBe(true);
  });
});
