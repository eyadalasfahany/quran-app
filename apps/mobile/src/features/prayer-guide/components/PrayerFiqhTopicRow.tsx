import { ListRow } from '@/shared/ui';

import type { PrayerFiqhTopicSummary } from '../data/prayerFiqhRepository';

export function PrayerFiqhTopicRow({
  topic,
  onPress,
  separator = false,
  testID,
}: {
  topic: PrayerFiqhTopicSummary;
  onPress: () => void;
  separator?: boolean;
  testID?: string;
}) {
  return (
    <ListRow
      onPress={onPress}
      separator={separator ? 'line' : undefined}
      subtitle={topic.summary ?? undefined}
      testID={testID ?? `prayer-fiqh-topic-${topic.slug}`}
      title={topic.title}
      titleVariant="body"
    />
  );
}