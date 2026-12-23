// Empty chat state: centered icon tile, intro and footer text (ADR 0107, ADR 0116 v2 icon tile).
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { type IconName, UiText, V2IconTile } from '@/shared/ui';

const CHAT: IconName = { ios: 'text.bubble', android: 'chat' };

export function FiqhEmptyChat() {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: theme.space[3] }}>
      <View style={{ gap: theme.space[3], alignItems: 'center' }}>
        <V2IconTile icon={CHAT} size={72} testID="fiqh-empty-icon" />

        <UiText style={{ textAlign: 'center', lineHeight: 26 }} variant="body">
          {t('fiqh.intro')}
        </UiText>

        <UiText
          tone="muted"
          style={{ textAlign: 'center', lineHeight: 19 }}
          variant="caption"
        >
          {`${t('fiqh.footer')} ${t('fiqh.followUpHint')}`}
        </UiText>
      </View>
    </View>
  );
}
