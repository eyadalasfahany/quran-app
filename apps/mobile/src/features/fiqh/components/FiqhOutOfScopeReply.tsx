// Production fiqh tab (ADR 0109), frame FiqhOutOfScope in screens/frames/fiqh.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText, useContrastColors } from '@/shared/ui';

/**
 * The reply to a question that is not about fiqh: a card labelled «رد آلي» with the model's short reply, which only says
 * what the tab does (checked by code in the service: no ruling, no verse or hadith, no number). When the service sent no
 * usable reply, the fixed line `fiqh.outOfScope.fallback` is shown instead. Nothing here is searched or quoted.
 */
export function FiqhOutOfScopeReply({ reply, testID = 'fiqh-out-of-scope' }: { reply: string | null; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();
  const text = reply ?? t('fiqh.outOfScope.fallback');

  return (
    <View
      accessibilityLabel={`${t('fiqh.outOfScope.label')}: ${text}`}
      accessible
      style={{
        backgroundColor: theme.colors.surfaceRaised,
        borderColor: colors.cardStroke,
        borderRadius: theme.radius.hero,
        borderWidth: theme.stroke.hairline,
        gap: theme.space[2],
        paddingHorizontal: 18,
        paddingVertical: theme.space[4],
      }}
      testID={testID}
    >
      <View
        style={{
          alignSelf: 'flex-start',
          backgroundColor: theme.colors.fillSecondary,
          borderRadius: theme.radius.pill,
          paddingHorizontal: 10,
          paddingVertical: 2,
        }}
      >
        <UiText tone="muted" variant="caption" weight={600}>
          {t('fiqh.outOfScope.label')}
        </UiText>
      </View>
      <UiText style={{ lineHeight: 26 }} variant="body">
        {text}
      </UiText>
    </View>
  );
}
