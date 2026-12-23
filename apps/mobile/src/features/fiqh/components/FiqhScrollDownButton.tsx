// Production fiqh tab (ADR 0109). Asked without a frame (developer, 6 Dec 2026): a round button with a down arrow while
// there is more of the chat below the screen.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { IconButton } from '@/shared/ui';

/** The round «scroll to the latest» button. The screen places it above the composer and shows it only when needed. */
export function FiqhScrollDownButton({ onPress, testID = 'fiqh-scroll-down' }: { onPress: () => void; testID?: string }) {
  const { t } = useTranslation();

  return (
    <View pointerEvents="box-none" style={{ alignItems: 'center' }}>
      <IconButton
        icon={{ ios: 'arrow.down', android: 'arrow_downward' }}
        label={t('fiqh.scrollDown')}
        onPress={onPress}
        testID={testID}
        variant="raised"
      />
    </View>
  );
}
