import { formatPlaybackClock, prayerClock } from '@/core/i18n/clock';

import { isJumuah } from '@/features/salah/data/prayer-name';

import type { PrayerKey, WidgetLabels } from '../snapshot/types';

import type { WidgetContext } from './context';

/** A prayer's name in the snapshot's language, for its instant `at`: Dhuhr on a Friday is «الجمعة». */
export function prayerName(labels: WidgetLabels, key: PrayerKey, at: number): string {
  switch (key) {
    case 'fajr':
      return labels.prayerFajr;
    case 'dhuhr':
      // A snapshot stored by an older app version has no Friday label.
      return (isJumuah(key, new Date(at)) ? (labels.prayerJumuah as string | undefined) : undefined) ?? labels.prayerDhuhr;
    case 'asr':
      return labels.prayerAsr;
    case 'maghrib':
      return labels.prayerMaghrib;
    case 'isha':
      return labels.prayerIsha;
  }
}

/** A prayer instant as the app writes it («٣:٤٧ م» in Arabic, the same formatter the app uses). */
export function prayerTime(ctx: WidgetContext, at: number): string {
  return prayerClock(new Date(at), ctx.locale);
}

/** Remaining time until `at`, static until the next widget refresh (ADR 0035 §4, amended 3 Nov 2026). */
export function prayerRemaining(ctx: WidgetContext, at: number): string {
  return formatPlaybackClock(at - ctx.now.getTime(), ctx.locale);
}
