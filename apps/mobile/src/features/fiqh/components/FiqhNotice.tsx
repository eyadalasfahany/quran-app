// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText, useContrastColors } from '@/shared/ui';

/** The fixed notice under every answer. Its wording is the one the developer approved (core/notice.py), held in i18n. */
export function FiqhNotice({ testID = 'fiqh-notice' }: { testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();

  return (
    <View
      accessibilityRole="text"
      style={{
        backgroundColor: theme.colors.surfaceRaised,
        borderColor: colors.line,
        borderRadius: theme.radius.lg,
        borderWidth: theme.stroke.hairline,
        padding: theme.space[4],
      }}
      testID={testID}
    >
      <UiText tone="muted" variant="subhead" style={{ lineHeight: 22 }}>
        {t('fiqh.notice')}
      </UiText>
    </View>
  );
}
