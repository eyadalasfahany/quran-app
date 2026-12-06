// Frame FiqhChatFull (screens/frames/fiqh): the limit card with a «محادثة جديدة» button. Shown after the last turn
// once the chat has reached FIQH_CHAT_MAX_TURNS.
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, type IconName, UiText, useContrastColors } from '@/shared/ui';

const ALERT: IconName = { ios: 'exclamationmark.circle', android: 'error' };
// The frame's card: 18 px across (no space token), the 56 px icon disc, a 17/24 message and a 44 pt pill button.
const CARD_PADDING_X = 18;
const ICON_DISC = 56;
const BODY_LINE_HEIGHT = 24;
const BUTTON_MIN_HEIGHT = 44;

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
        borderColor: colors.line,
        borderRadius: theme.radius.hero,
        borderWidth: theme.stroke.hairline,
        gap: theme.space[3],
        paddingHorizontal: CARD_PADDING_X,
        paddingVertical: theme.space[5],
      }}
      testID={testID}
    >
      <View style={{ alignItems: 'center', gap: theme.space[3] }}>
        <View
          style={{
            alignItems: 'center',
            backgroundColor: theme.colors.fillSecondary,
            borderRadius: ICON_DISC / 2,
            height: ICON_DISC,
            justifyContent: 'center',
            width: ICON_DISC,
          }}
        >
          <Icon color={theme.colors.brand} name={ALERT} size={26} />
        </View>
        <UiText style={{ lineHeight: BODY_LINE_HEIGHT, textAlign: 'center' }} variant="body">
          {t('fiqh.chatFull.message')}
        </UiText>
      </View>
      <Pressable
        accessibilityLabel={t('fiqh.chatFull.button')}
        accessibilityRole="button"
        onPress={onNewChat}
        style={({ pressed }) => ({
          alignItems: 'center',
          backgroundColor: theme.colors.brand,
          borderRadius: theme.radius.pill,
          justifyContent: 'center',
          minHeight: BUTTON_MIN_HEIGHT,
          opacity: pressed ? theme.opacity.pressed : 1,
          paddingHorizontal: theme.space[5],
        })}
        testID={`${testID}-button`}
      >
        <UiText tone="onBrand" variant="headline" weight={600}>
          {t('fiqh.chatFull.button')}
        </UiText>
      </Pressable>
    </View>
  );
}
