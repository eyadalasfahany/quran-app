// The follow-up questions the service offers under an answer (ADR 0127). Each offer is a question the service wrote:
// it is shown exactly as given, and a tap asks it as the next question in the same conversation.
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

// The frame's rows (FiqhChatConversational): 44 pt tall targets, the 14 pt radius, raised surface and the line hairline.
const ROW_MIN_HEIGHT = 44;

export function FiqhFollowUps({
  offers,
  onAsk,
  disabled = false,
  testID = 'fiqh-follow-ups',
}: {
  offers: string[];
  onAsk: (question: string) => void;
  disabled?: boolean;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();

  if (offers.length === 0) {
    return null;
  }

  return (
    <View style={{ gap: theme.space[2] }} testID={testID}>
      <UiText tone="muted" variant="caption" weight={600}>
        {t('fiqh.offers.title')}
      </UiText>
      {offers.map((offer, index) => (
        <Pressable
          accessibilityHint={t('fiqh.offers.hint')}
          accessibilityLabel={offer}
          accessibilityRole="button"
          accessibilityState={{ disabled }}
          disabled={disabled}
          key={`${index}-${offer}`}
          onPress={() => onAsk(offer)}
          style={({ pressed }) => ({
            alignItems: 'flex-start',
            backgroundColor: theme.colors.surfaceRaised,
            borderColor: theme.colors.line,
            borderRadius: theme.radius.md,
            borderWidth: theme.stroke.hairline,
            justifyContent: 'center',
            minHeight: ROW_MIN_HEIGHT,
            opacity: disabled ? theme.opacity.disabled : pressed ? theme.opacity.pressed : 1,
            paddingHorizontal: theme.space[4],
            paddingVertical: theme.space[2],
          })}
          testID={`${testID}-${index}`}
        >
          <UiText style={{ lineHeight: 22 }} variant="subhead">
            {offer}
          </UiText>
        </Pressable>
      ))}
    </View>
  );
}
