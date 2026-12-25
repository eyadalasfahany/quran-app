import { useTranslation } from 'react-i18next';
import { Linking, Pressable } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

import { AMGAD_SAMIR_URL } from '../routes';

/** The credit under every page of the muhasaba: whose sheet it is, and the way to its own page. */
export function MuhasabaCredit({ testID = 'muhasaba-credit' }: { testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => {
        void Linking.openURL(AMGAD_SAMIR_URL);
      }}
      style={({ pressed }) => [{ alignItems: 'center', justifyContent: 'center', minHeight: theme.size.touchTarget }, pressed ? { opacity: theme.opacity.pressed } : null]}
      testID={testID}
    >
      <UiText align="center" tone="muted" variant="label" weight={400}>
        {t('muhasaba.credit')}
        {' · '}
        <UiText style={{ color: theme.colors.goldInk }} variant="label" weight={600}>
          amgadsamir.com
        </UiText>
      </UiText>
    </Pressable>
  );
}
