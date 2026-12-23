import { FlatList, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { useContrastColors } from '@/shared/ui';

import type { PrayerFiqhTopicSummary } from '../data/prayerFiqhRepository';
import { PrayerFiqhTopicRow } from './PrayerFiqhTopicRow';

export function PrayerFiqhTopicList({
  topics,
  onSelectTopic,
  testID = 'prayer-fiqh-topic-list',
}: {
  topics: readonly PrayerFiqhTopicSummary[];
  onSelectTopic: (slug: string) => void;
  testID?: string;
}) {
  const theme = useTheme();
  const colors = useContrastColors();

  return (
    <View
      style={{
        backgroundColor: theme.colors.surfaceRaised,
        borderColor: colors.line,
        borderRadius: theme.radius.lg,
        borderWidth: theme.stroke.hairline,
        overflow: 'hidden',
      }}
      testID={testID}
    >
      <FlatList
        data={[...topics]}
        keyExtractor={(topic) => topic.slug}
        renderItem={({ item, index }) => (
          <PrayerFiqhTopicRow
            onPress={() => onSelectTopic(item.slug)}
            separator={index < topics.length - 1}
            topic={item}
          />
        )}
        scrollEnabled={false}
      />
    </View>
  );
}