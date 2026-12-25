import { METRIC_PREFIXES, METRICS, metricId } from '@/features/rewards/data/metrics';

/**
 * What the app can truly know a person did, and the deed it stands for (ADR 0153). It never guesses: the prayers, the
 * fast, the memorising, the ghusl and the like are ticked by hand.
 */

/** «قراءة ستة أرباع»: six quarters of a hizb are about fifteen mushaf pages. */
export const SIX_QUARTERS_PAGES = 15;
/** «الصلاة على النبي ١٠٠ مرة». */
export const SALAWAT_COUNT = 100;

/** Written by the recorders below under the `item:` prefix, which no badge reads. */
export const muhasabaMetric = (itemKey: string): string => metricId(METRIC_PREFIXES.item, `muhasaba:${itemKey}`);

const session = (id: string) => metricId(METRIC_PREFIXES.azkarSession, id);

/** A deed is known once one of these totals reaches its amount on the day. */
export const KNOWN_TOTALS: readonly { metric: string; item: string; atLeast: number }[] = [
  { metric: session('after_waking'), item: 'waking-dhikr', atLeast: 1 },
  { metric: session('morning'), item: 'morning-dhikr', atLeast: 1 },
  { metric: session('evening'), item: 'evening-dhikr', atLeast: 1 },
  { metric: METRICS.quranPages, item: 'quran-reading', atLeast: SIX_QUARTERS_PAGES },
  { metric: METRICS.kahfFriday, item: 'surat-al-kahf', atLeast: 1 },
  { metric: muhasabaMetric('prayer-on-prophet'), item: 'prayer-on-prophet', atLeast: SALAWAT_COUNT },
  ...['sleeping-dhikr', 'post-fajr-dhikr', 'post-dhuhr-dhikr', 'post-asr-dhikr', 'post-maghrib-dhikr', 'post-isha-dhikr'].map((item) => ({ metric: muhasabaMetric(item), item, atLeast: 1 })),
];

/** The deed of the after-prayer Azkar, by prayer. */
export const POST_PRAYER_ITEM = {
  fajr: 'post-fajr-dhikr',
  dhuhr: 'post-dhuhr-dhikr',
  asr: 'post-asr-dhikr',
  maghrib: 'post-maghrib-dhikr',
  isha: 'post-isha-dhikr',
} as const;

/** One occasion: the duas said at it. `hisn` are numbers in Hisn al-Muslim, the same in the Duas and the Azkar sections. */
type Occasion = { hisn: readonly number[]; others?: readonly string[] };

/**
 * The everyday adhkar and their duas in the app. A deed with two occasions («دخول المنزل والخروج منه») is known once a dua
 * of each was read that day.
 */
export const EVERYDAY_DUAS: Readonly<Record<string, readonly Occasion[]>> = {
  'bathroom-dhikr': [{ hisn: [10], others: ['masnun:160', 'masnun:161', 'hadeethenc:10571'] }, { hisn: [11] }],
  'clothing-dhikr': [{ hisn: [5, 6], others: ['masnun:146', 'masnun:147'] }, { hisn: [9] }],
  'wudu-dhikr': [{ hisn: [12] }, { hisn: [13, 14, 15], others: ['masnun:171', 'masnun:172'] }],
  'home-entering-leaving-dhikr': [
    { hisn: [18], others: ['masnun:157', 'masnun:159'] },
    { hisn: [16, 17], others: ['masnun:154', 'masnun:155', 'masnun:156', 'hadeethenc:3504'] },
  ],
  'mosque-entering-leaving-dhikr': [
    { hisn: [20], others: ['masnun:175', 'masnun:176', 'masnun:177', 'masnun:178', 'hadeethenc:8294', 'hadeethenc:65092'] },
    { hisn: [21], others: ['masnun:179', 'masnun:180', 'masnun:181', 'masnun:182', 'masnun:183', 'hadeethenc:65092'] },
  ],
  'mosque-walking-dhikr': [{ hisn: [19], others: ['masnun:173', 'masnun:174'] }],
  'eating-drinking-dhikr': [{ hisn: [178, 179] }, { hisn: [180, 181], others: ['masnun:905', 'masnun:906'] }],
  'riding-dhikr': [{ hisn: [206] }],
};

const hisnEntryKey = (number: number) => `hisn-al-muslim:entry-${String(number).padStart(6, '0')}`;
const duaMetric = (duaKey: string) => metricId(METRIC_PREFIXES.item, `dua:${duaKey}`);
const entryMetric = (entryKey: string) => metricId(METRIC_PREFIXES.item, `azkar:${entryKey}`);

/** The metrics of one occasion: its duas read in the Duas section, and its Azkar entries said in the reader. */
export function occasionMetrics(occasion: Occasion): string[] {
  return [
    ...occasion.hisn.flatMap((number) => [duaMetric(`sunnah-hisn:${number}`), duaMetric(hisnEntryKey(number)), entryMetric(hisnEntryKey(number))]),
    ...(occasion.others ?? []).map(duaMetric),
  ];
}

const EVERYDAY_ENTRIES = new Set(Object.values(EVERYDAY_DUAS).flatMap((occasions) => occasions.flatMap((occasion) => occasion.hisn.map(hisnEntryKey))));

/** The metric of an Azkar reader unit said in full, when it is one of the everyday duas; null otherwise. */
export function everydayUnitMetric(unitKey: string): string | null {
  const entryKey = unitKey.split(':', 2).join(':');
  return EVERYDAY_ENTRIES.has(entryKey) ? entryMetric(entryKey) : null;
}

/** Every metric the deeds read. */
export const KNOWN_METRICS: readonly string[] = [
  ...new Set([...KNOWN_TOTALS.map((total) => total.metric), ...Object.values(EVERYDAY_DUAS).flatMap((occasions) => occasions.flatMap(occasionMetrics))]),
];

/** The deeds known from a day's totals. */
export function knownItems(totals: ReadonlyMap<string, number>): Set<string> {
  const items = new Set(KNOWN_TOTALS.filter(({ metric, atLeast }) => (totals.get(metric) ?? 0) >= atLeast).map(({ item }) => item));
  for (const [item, occasions] of Object.entries(EVERYDAY_DUAS)) {
    if (occasions.every((occasion) => occasionMetrics(occasion).some((metric) => (totals.get(metric) ?? 0) > 0))) {
      items.add(item);
    }
  }
  return items;
}

/** The dua «اقرأ» opens for an everyday deed: the first occasion not read yet that day. */
export function duaToRead(item: string, totals: ReadonlyMap<string, number>): string | null {
  const occasions = EVERYDAY_DUAS[item];
  if (occasions === undefined) {
    return null;
  }
  const next = occasions.find((occasion) => occasionMetrics(occasion).every((metric) => (totals.get(metric) ?? 0) === 0)) ?? occasions[0]!;
  return `sunnah-hisn:${next.hisn[0]}`;
}

const MARKS = /[\u0610-\u061a\u0640\u064b-\u065f\u0670]/g;

/** True when the misbaha's own label names the salawat («اللهم صلِّ على محمد», «الصلاة على النبي», "Salawat"). */
export function isSalawatLabel(label: string): boolean {
  const text = label.replace(MARKS, '').toLowerCase();
  return /salawat|durood/.test(text) || (/صل/.test(text) && /محمد|النبي|نبينا|الرسول|رسول الله/.test(text));
}
