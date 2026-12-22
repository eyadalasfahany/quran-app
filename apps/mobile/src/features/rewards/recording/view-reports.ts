import { recordItemOnce } from '../data/activity-repository';
import { METRIC_PREFIXES, METRICS, metricId } from '../data/metrics';
import { OTHER_PLACE_ID } from '@/features/seerah/types';

import { deferActivity, reportOncePerDay } from './buffer';

/**
 * A hadith on screen for 3 s: the read and its collection, once per hadith per day. The day's mark is the item's own row
 * (`recordItemOnce`), stored, so a restart does not count it twice. The item key is the same whichever screen shows it.
 */
export function reportHadithView(slug: string, hadithNumber: string): void {
  deferActivity((store) =>
    recordItemOnce(`hadith:${slug}:${hadithNumber}`, [METRICS.hadithRead, metricId(METRIC_PREFIXES.hadithCollection, slug)], store),
  );
}

/** A dua on screen for 3 s: once per dua per day, stored as the dua's own item row. */
export function reportDuaView(duaKey: string): void {
  deferActivity((store) => recordItemOnce(`dua:${duaKey}`, [METRICS.duaRead], store));
}

/** A seerah event on screen: its event, its era and its places, once a day each. */
export function reportSeerahEvent(event: { id: string; era: string | null; placeId: string; alsoPlaceIds: readonly string[] }): void {
  reportOncePerDay(metricId(METRIC_PREFIXES.seerahEvent, event.id));
  if (event.era !== null) {
    reportOncePerDay(metricId(METRIC_PREFIXES.seerahLevel, event.era));
  }
  for (const placeId of new Set([event.placeId, ...event.alsoPlaceIds])) {
    if (placeId !== OTHER_PLACE_ID) {
      reportOncePerDay(metricId(METRIC_PREFIXES.seerahPlace, placeId));
    }
  }
}
