import { NextPrayerWidget } from './NextPrayerWidget';
import { widgetContext } from './context';
import { isNightAt } from './sky';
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
  it('shows the caption, the prayer name, its time and the time left from the snapshot', () => {
    const snapshot = fullSnapshot();
    const stateAt = snapshot.prayer.entries.find((entry) => entry.at > now.getTime())!;
    const remaining = formatPlaybackClock(stateAt.at - now.getTime(), 'en');

    expect(textsOf(NextPrayerWidget(ctx()))).toEqual(
      expect.arrayContaining(['PRAYER asr', 'LABEL nextPrayer', 'LABEL remaining', remaining]),
    );
    expect(textsOf(NextPrayerWidget(ctx()))).not.toContain('PLACE');
  });

  it('draws no prayer dots or chip row on the small card', () => {
    const dots = walk(NextPrayerWidget(ctx())).filter((node) => {
      const style = styleOf(node);
      return style.width === 8 && style.height === 8;
    });
    expect(dots).toHaveLength(0);
  });

  it('opens the prayer screen on tap and labels the card for TalkBack', () => {
    const snapshot = fullSnapshot();
    const stateAt = snapshot.prayer.entries.find((entry) => entry.at > now.getTime())!;
    const remaining = formatPlaybackClock(stateAt.at - now.getTime(), 'en');
    const root = NextPrayerWidget(ctx()) as { props: Record<string, unknown> };
    expect(root.props.clickAction).toBe('OPEN_URI');
    expect(root.props.clickActionData).toEqual({ uri: 'taybah://salah' });
    const time = prayerClock(new Date(stateAt.at), 'en');
    expect(root.props.accessibilityLabel).toBe(`LABEL nextPrayer: PRAYER asr ${time}, LABEL remaining ${remaining}`);
  });

  it('uses heroInk for the name and heroAccent for the time left', () => {
    const context = ctx('en', 'light');
    const tree = NextPrayerWidget(context);
    const snapshot = fullSnapshot();
    const stateAt = snapshot.prayer.entries.find((entry) => entry.at > now.getTime())!;
    const remaining = formatPlaybackClock(stateAt.at - now.getTime(), 'en');
    expect(textStyle(tree, 'PRAYER asr').color).toBe(context.palette.heroInk);
    expect(textStyle(tree, remaining).color).toBe(context.palette.heroAccent);
  });

  it('draws the sky as the day or night top-to-bottom gradient and the mosque art at 55% opacity', () => {
    const context = ctx('en', 'light');
    const tree = NextPrayerWidget(context);
    const root = tree as { props: { style: Record<string, unknown> } };
    const { palette } = context;
    const sky = isNightAt(context)
      ? { from: palette.heroNightTop, orientation: 'TOP_BOTTOM', to: palette.heroNightBottom }
      : { from: palette.heroDayTop, orientation: 'TOP_BOTTOM', to: palette.heroDayBottom };
    expect(root.props.style.backgroundGradient).toEqual(sky);
    expect(root.props.style.backgroundColor).toBeUndefined();
    expect(cardRootFill(tree)).toBe(sky.from);
    expect(walk(tree).some((node) => typeof node.props.svg === 'string' && node.props.svg.includes('opacity="0.55"'))).toBe(true);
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

  it('uses Arabic-Indic digits in the prayer time and remaining in Arabic', () => {
    expect(hasArabicIndicNumerals(NextPrayerWidget(ctx('ar')))).toBe(true);
  });
});
