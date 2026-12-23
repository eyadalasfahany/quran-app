import { openContentDb, useContentDb } from '@/core/db/content/open';
import { useLocale } from '@/core/i18n';

import {
  getPrayerFiqhTopicWithItems,
  hasPrayerFiqhContent,
  listPrayerFiqhTopics,
  type PrayerFiqhTopicDetail,
  type PrayerFiqhTopicSummary,
} from './prayerFiqhRepository';
import { usePrayerFiqhContent } from './usePrayerFiqhContent';

export type PrayerFiqhGuide = {
  /** content.db is open. Until then the tab draws nothing rather than claim the pack is missing. */
  ready: boolean;
  available: boolean;
  topics: readonly PrayerFiqhTopicSummary[];
  /** The topic at `index` with its items, or null when there is none. */
  topic: PrayerFiqhTopicDetail | null;
};

/** The أحكام tab's data: every topic for the strip, and the one at `index` for the page. */
export function usePrayerFiqhGuide(index: number): PrayerFiqhGuide {
  const locale = useLocale();
  const { ready } = useContentDb();

  // `ready` in deps: a read before content.db opens fails, and must run again once it opens.
  const available = usePrayerFiqhContent(false, hasPrayerFiqhContent, [ready]);
  const topics = usePrayerFiqhContent<PrayerFiqhTopicSummary[]>(
    [],
    () => listPrayerFiqhTopics(openContentDb().executor, locale),
    [ready, locale],
  );
  const slug = topics[index]?.slug ?? null;
  const topic = usePrayerFiqhContent<PrayerFiqhTopicDetail | null>(
    null,
    () => (slug === null ? null : getPrayerFiqhTopicWithItems(openContentDb().executor, slug, locale)),
    [ready, locale, slug],
  );

  return { ready, available, topics, topic };
}
