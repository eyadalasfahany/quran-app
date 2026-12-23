import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText, V2Card, V2IconTile, V2PillButton, type IconName } from '@/shared/ui';

const CHECK: IconName = { ios: 'checkmark', android: 'check' };

/**
 * The short «أحسنت» state once every row is done (ADR 0053 §4; screens/frames/redesign-v2/DiscoverV2Cards): a gold
 * card with a 52 pt check tile, the title, the line and a «تم» pill. «تم» acknowledges the set, and the card goes away.
 */
export function DiscoverDoneState({ onFinish, testID = 'discover-done-state' }: { onFinish: () => void; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <V2Card style={{ gap: theme.space[3] }} testID={testID} variant="gold">
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[3] }}>
        <V2IconTile icon={CHECK} size={52} />
        <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
          <UiText accessibilityRole="header" variant="displaySm">
            {t('discover.done.title')}
          </UiText>
          <UiText tone="muted" variant="caption">
            {t('discover.done.body')}
          </UiText>
        </View>
      </View>
      <V2PillButton chevron={false} label={t('discover.done.action')} onPress={onFinish} testID="discover-done-action" />
    </V2Card>
  );
}
