// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

/** The strip above the preview: it says this screen is a development build (frames: «نسخة تجريبية للمطوّر»). */
export function FiqhDevBanner({ testID = 'fiqh-dev-banner' }: { testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <View
      accessibilityLabel={t('fiqh.banner')}
      accessibilityRole="text"
      style={{ alignItems: 'center', backgroundColor: theme.colors.highlightGold, paddingVertical: theme.space[2] }}
      testID={testID}
    >
      <UiText tone="goldInk" variant="caption" weight={600}>
        {t('fiqh.banner')}
      </UiText>
    </View>
  );
}
