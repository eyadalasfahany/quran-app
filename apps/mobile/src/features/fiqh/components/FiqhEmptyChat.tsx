// Empty chat state: centered icon, intro and footer text (ADR 0107).
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, type IconName, UiText } from '@/shared/ui';

const CHAT: IconName = { ios: 'text.bubble', android: 'chat' };

export function FiqhEmptyChat() {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: theme.space[3] }}>
      <View style={{ gap: theme.space[3], alignItems: 'center' }}>
        <View
          style={{
            width: 64,
            height: 64,
            borderRadius: 32,
            backgroundColor: theme.colors.fillSecondary,
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          <Icon color={theme.colors.brand} name={CHAT} size={30} />
        </View>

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
