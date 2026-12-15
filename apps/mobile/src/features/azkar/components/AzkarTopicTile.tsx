import { useTranslation } from 'react-i18next';

import { useTheme } from '@/core/theme';
import { UiText, V2Card } from '@/shared/ui';

/** A browse topic (screens/, #AzkarHome «المواضيع»): the name over its dhikr count, on a v2 card. */
export function AzkarTopicTile({
  title,
  countText,
  onPress,
  testID = 'azkar-topic-tile',
}: {
  title: string;
  countText: string;
  onPress: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <V2Card
      accessibilityLabel={t('common.a11yPair', { label: title, title: countText })}
      onPress={onPress}
      style={{ flex: 1, gap: theme.space[2], justifyContent: 'center', minHeight: theme.size.touchTarget * 2 }}
      testID={testID}
    >
      <UiText variant="body" weight={600}>
        {title}
      </UiText>
      <UiText tone="muted" variant="caption">
        {countText}
      </UiText>
    </V2Card>
  );
}
