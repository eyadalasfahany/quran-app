import { NextPrayerWideWidget } from './NextPrayerWideWidget';
import { widgetContext } from './context';
import { isNightAt } from './sky';
import { fullSnapshot } from '../snapshot/test-fixtures';
import { textsOf } from './test-tree';

const now = new Date(2026, 10, 2, 12, 0);
const ctx = (locale: 'ar' | 'en') =>
  widgetContext({ mode: 'light', now, scheme: 'taybah', snapshot: fullSnapshot({ locale }) });

describe('NextPrayerWideWidget', () => {
  // The first prayer text is the header's name; the five tiles follow it in time order.
  const tilesOf = (texts: string[]) => texts.filter((text) => text.startsWith('PRAYER ')).slice(1);

  it('lists the five times of the day in time order for English', () => {
    const texts = textsOf(NextPrayerWideWidget(ctx('en')));
    expect(tilesOf(texts)).toEqual(['PRAYER fajr', 'PRAYER dhuhr', 'PRAYER asr', 'PRAYER maghrib', 'PRAYER isha']);
  });

  it('writes the first prayer last in Arabic so it sits on the right', () => {
    const texts = textsOf(NextPrayerWideWidget(ctx('ar')));
    expect(tilesOf(texts)).toEqual(['PRAYER isha', 'PRAYER maghrib', 'PRAYER asr', 'PRAYER dhuhr', 'PRAYER fajr']);
  });

  it('names Dhuhr الجمعة on a Friday, and Dhuhr when an older snapshot has no Friday label', () => {
    const friday = new Date(2026, 10, 6, 9, 3).getTime();
    const snapshot = fullSnapshot({ prayer: { entries: [{ at: friday, key: 'dhuhr' }], place: null, validUntil: friday } });
    const at = (labels: typeof snapshot.labels) =>
      textsOf(
        NextPrayerWideWidget(
          widgetContext({ mode: 'light', now: new Date(2026, 10, 6, 8), scheme: 'taybah', snapshot: { ...snapshot, labels } }),
        ),
      ).filter((text) => text.startsWith('PRAYER '));
    const { prayerJumuah: _, ...older } = snapshot.labels;

    expect(at(snapshot.labels)).toEqual(['PRAYER jumuah', 'PRAYER jumuah']);
    expect(at(older as typeof snapshot.labels)).toEqual(['PRAYER dhuhr', 'PRAYER dhuhr']);
  });

  it('draws the sky as the day or night top-to-bottom gradient', () => {
    const context = ctx('en');
    const root = NextPrayerWideWidget(context) as { props: { style: Record<string, unknown> } };
    const { palette } = context;
    const night = isNightAt(context);
    expect(root.props.style.backgroundGradient).toEqual({
      from: night ? palette.heroNightTop : palette.heroDayTop,
      orientation: 'TOP_BOTTOM',
      to: night ? palette.heroNightBottom : palette.heroDayBottom,
    });
    expect(root.props.style.backgroundColor).toBeUndefined();
  });

  it('shows the stale state without the times', () => {
    const late = widgetContext({ mode: 'light', now: new Date(2026, 11, 20), scheme: 'taybah', snapshot: fullSnapshot() });
    expect(textsOf(NextPrayerWideWidget(late))).toEqual(['LABEL nextPrayer', 'LABEL stale']);
  });
});
