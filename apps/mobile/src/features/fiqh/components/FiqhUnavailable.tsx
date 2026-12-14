// The fiqh tab while the assistant is off on the server (ADR 0116, decision 4). Frame: screens/frames/redesign-v2/FiqhUnavailableV2.html.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTabContentBottom } from '@/core/layout';
import { Button, Screen, UiText, V2IconTile } from '@/shared/ui';

// Same icon names as the tab in `app/(main)/_layout.tsx` (FIQH_ICON).
const FIQH_ICON = { ios: 'text.bubble', android: 'chat' } as const;

/** The unavailable state of the fiqh tab: the circle stays, the screen says the assistant is off and offers a retry. */
export function FiqhUnavailable({ onRetry, retrying = false }: { onRetry: () => void; retrying?: boolean }) {
  const { t } = useTranslation();
  const bottom = useTabContentBottom();

  return (
    <Screen testID="fiqh-unavailable">
      <View
        style={{
          alignItems: 'center',
          flex: 1,
          gap: 14,
          justifyContent: 'center',
          paddingBottom: bottom,
          paddingHorizontal: 32,
        }}
      >
        <V2IconTile icon={FIQH_ICON} size={72} testID="fiqh-unavailable-icon" />
        <UiText accessibilityRole="header" align="center" style={{ fontSize: 26 }} variant="displayMd">
          {t('fiqh.unavailable.title')}
        </UiText>
        <UiText align="center" tone="muted" variant="subhead">
          {t('fiqh.unavailable.body')}
        </UiText>
        <Button
          disabled={retrying}
          label={t('fiqh.unavailable.retry')}
          onPress={onRetry}
          testID="fiqh-unavailable-retry"
          variant="primary"
        />
      </View>
    </Screen>
  );
}
