import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText, v2ToneColors } from '@/shared/ui';

/** The «جديد» chip on a row added since the person last finished or hid the card (ADR 0053 §5): a rose chip (ADR 0116). */
export function DiscoverNewBadge({ testID }: { testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { tile, ink } = v2ToneColors(theme.colors, 'rose');

  return (
    <View
      style={{
        backgroundColor: tile,
        borderRadius: theme.radius.pill,
        flexShrink: 0,
        paddingHorizontal: theme.space[2],
        paddingVertical: theme.space[1],
      }}
      testID={testID}
    >
      <UiText style={{ color: ink }} variant="caption" weight={600}>
        {t('discover.newBadge')}
      </UiText>
    </View>
  );
}
