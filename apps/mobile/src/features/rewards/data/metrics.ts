/**
 * The metric names written to `activity_days` (ADR 0135). The recorders write them and the badge rules read them, so
 * they are listed once here. A stored name never changes: a renamed metric would lose the person's history.
 */
export const METRICS = {
  /** Mushaf pages read; a page counts once a day, when the reader moves on to the next page. */
  quranPages: 'quran_pages',
  /** Ayahs that start on the pages counted by `quran_pages`. */
  quranAyahs: 'quran_ayahs',
  /** The day counts for the reading streak (value 1). */
  readingDay: 'reading_day',
  /** With `readingDay`: the day was made up before the next day's Dhuhr (Muslim 747). */
  readingMakeup: 'reading_makeup',
  /** Surat al-Kahf was read in full on this Friday. */
  kahfFriday: 'kahf_friday',
  quranListenSeconds: 'quran_listen_seconds',
  /**
   * Seconds the reader screen was open with the app in front, and the person was moving or touching it (the time stops
   * on a lock, another app, or 5 minutes on one page with no touch). Written by `ReadingTimeTracker`. It starts at zero
   * on the day it ships: days before the first recorded second are unknown, not zero.
   */
  quranReadSeconds: 'quran_read_seconds',
  sibhaTaps: 'sibha_taps',
  /** The misbaha target was reached on this day. */
  sibhaTarget: 'sibha_target',
  hadithRead: 'hadith_read',
  duaRead: 'dua_read',
} as const;

/** Prefixes of the metrics that carry an id: `${prefix}${id}`. */
export const METRIC_PREFIXES = {
  /** + the Azkar session category id: morning, evening, after_prayer, before_sleep, after_waking. */
  azkarSession: 'azkar_session:',
  /** + the reader unit key: counted repetitions of one dhikr that has a sourced count. */
  dhikr: 'dhikr:',
  /** + reciter id */
  listenReciter: 'listen_reciter:',
  /** + chapter id: the surah was listened to until its natural end. */
  listenSurah: 'listen_surah:',
  /** + collection slug: hadiths read in that collection. */
  hadithCollection: 'hadith_collection:',
  /** + the Name's id */
  name: 'name:',
  /** + event id */
  seerahEvent: 'seerah_event:',
  /** + the event's era: `bh` or `ah` */
  seerahLevel: 'seerah_level:',
  /** + place id */
  seerahPlace: 'seerah_place:',
  /** + guide id, when its last step was reached: hajj, umrah, siyam, or a prayer-guide tab. */
  guide: 'guide:',
  /**
   * + an item's own key, such as `hadith:bukhari:1`: written once per item per day by `recordItemOnce`, so the same item
   * never counts twice in a day, even after the app restarts. No badge rule reads it.
   */
  item: 'item:',
  /** + feature id: the first use of a feature that Discover and the personal tables do not record. */
  feature: 'feature:',
} as const;

export type MetricPrefix = (typeof METRIC_PREFIXES)[keyof typeof METRIC_PREFIXES];

export function metricId(prefix: MetricPrefix, id: string | number): string {
  return `${prefix}${id}`;
}
