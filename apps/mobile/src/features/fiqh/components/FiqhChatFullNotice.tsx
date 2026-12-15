// Frame FiqhChatFull (screens/frames/fiqh): the limit card with a «محادثة جديدة» button. Shown after the last turn
// once the chat has reached FIQH_CHAT_MAX_TURNS. The card, icon tile and pill are the Redesign v2 parts (ADR 0116).
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { type IconName, UiText, useContrastColors, V2IconTile, V2PillButton } from '@/shared/ui';

const ALERT: IconName = { ios: 'exclamationmark.circle', android: 'error' };
// The frame's card: 18 px across (no space token), and a 17/24 message.
const CARD_PADDING_X = 18;
const BODY_LINE_HEIGHT = 24;

export function FiqhChatFullNotice({ onNewChat, testID = 'fiqh-chat-full' }: { onNewChat: () => void; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();

  return (
    <View
      accessibilityLabel={t('fiqh.chatFull.message')}
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      style={{
        alignItems: 'center',
        backgroundColor: theme.colors.surfaceRaised,
        borderColor: colors.cardStroke,
        borderRadius: theme.radius.hero,
        borderWidth: theme.stroke.hairline,
        gap: theme.space[3],
        paddingHorizontal: CARD_PADDING_X,
        paddingVertical: theme.space[5],
      }}
      testID={testID}
    >
      <View style={{ alignItems: 'center', gap: theme.space[3] }}>
        <V2IconTile icon={ALERT} size={52} testID={`${testID}-icon`} />
        <UiText style={{ lineHeight: BODY_LINE_HEIGHT, textAlign: 'center' }} variant="body">
          {t('fiqh.chatFull.message')}
        </UiText>
      </View>
      <V2PillButton chevron={false} fullWidth label={t('fiqh.chatFull.button')} onPress={onNewChat} testID={`${testID}-button`} />
    </View>
  );
}
