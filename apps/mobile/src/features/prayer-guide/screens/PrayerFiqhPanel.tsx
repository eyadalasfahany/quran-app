import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { openContentDb, useContentDb } from '@/core/db/content/open';

import { PrayerFiqhTopicDetail } from '../components/PrayerFiqhTopicDetail';
import { PrayerFiqhTopicList } from '../components/PrayerFiqhTopicList';
import { PrayerFiqhUnavailableState } from '../components/PrayerFiqhUnavailableState';
import {
  getPrayerFiqhTopicWithItems,
  hasPrayerFiqhContent,
  listPrayerFiqhTopics,
} from '../data/prayerFiqhRepository';
import { usePrayerFiqhContent } from '../data/usePrayerFiqhContent';

export function PrayerFiqhPanel({ testID = 'prayer-fiqh-panel' }: { testID?: string }) {
  const theme = useTheme();
  const locale = useLocale();
  const { ready } = useContentDb();
  const [selectedTopicSlug, setSelectedTopicSlug] = useState<string | null>(null);

  // `ready` in deps: a read before content.db opens fails, and must run again once it opens.
  const available = usePrayerFiqhContent(false, hasPrayerFiqhContent, [ready]);
  const topics = usePrayerFiqhContent([], () => listPrayerFiqhTopics(openContentDb().executor, locale), [ready, locale]);
  const topicDetail = usePrayerFiqhContent(
    null,
    () => (selectedTopicSlug === null ? null : getPrayerFiqhTopicWithItems(openContentDb().executor, selectedTopicSlug, locale)),
    [ready, locale, selectedTopicSlug],
  );

  // Still opening: draw nothing rather than claim the pack is missing.
  if (!ready) {
    return <View testID={testID} />;
  }

  if (!available) {
    return (
      <View style={{ paddingHorizontal: theme.space[4], paddingTop: theme.space[4] }} testID={testID}>
        <PrayerFiqhUnavailableState />
      </View>
    );
  }

  return (
    <ScrollView
      contentContainerStyle={{ gap: theme.space[4], paddingBottom: theme.space[4], paddingTop: theme.space[4] }}
      scrollsToTop={false}
      showsVerticalScrollIndicator={false}
      testID={testID}
    >
      {selectedTopicSlug === null || topicDetail === null ? (
        <View style={{ paddingHorizontal: theme.space[4] }}>
          <PrayerFiqhTopicList onSelectTopic={setSelectedTopicSlug} topics={topics} />
        </View>
      ) : (
        <PrayerFiqhTopicDetail onBack={() => setSelectedTopicSlug(null)} topic={topicDetail} />
      )}
    </ScrollView>
  );
}