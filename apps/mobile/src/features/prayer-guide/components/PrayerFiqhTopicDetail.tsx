import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Button, UiText } from '@/shared/ui';

import type { PrayerFiqhTopicDetail as PrayerFiqhTopicDetailModel } from '../data/prayerFiqhRepository';
import { PrayerFiqhItemCard } from './PrayerFiqhItemCard';

export function PrayerFiqhTopicDetail({
  topic,
  onBack,
  testID = 'prayer-fiqh-topic-detail',
}: {
  topic: PrayerFiqhTopicDetailModel;
  onBack: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <View style={{ gap: theme.space[4] }} testID={testID}>
      <Button label={t('prayerGuide.fiqh.backToTopics')} onPress={onBack} testID={`${testID}-back`} variant="ghost" />
      <View style={{ gap: theme.space[2], paddingHorizontal: theme.space[4] }}>
        <UiText accessibilityRole="header" variant="title" weight={600}>
          {topic.title}
        </UiText>
        {topic.summary === null ? null : (
          <UiText tone="muted" variant="body">
            {topic.summary}
          </UiText>
        )}
      </View>
      <View style={{ gap: theme.space[3], paddingHorizontal: theme.space[4] }}>
        {topic.items.map((item) => (
          <PrayerFiqhItemCard item={item} key={item.slug} testID={`${testID}-item-${item.slug}`} />
        ))}
      </View>
    </View>
  );
}