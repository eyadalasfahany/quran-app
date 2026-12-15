import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

import type { VisibilityZone } from '../data/crescent';

const LETTER_KEY = { A: 'a', B: 'b', C: 'c', D: 'd' } as const;

/** The zone name at the end of the estimate card's header, «المنطقة د» / "Zone D" (glassSelected: the brand at 10%). */
export function VisibilityZonePill({ zone, testID = 'moon-zone-pill' }: { zone: VisibilityZone; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <View
      style={{
        alignSelf: 'flex-start',
        backgroundColor: theme.colors.glassSelected,
        borderRadius: theme.radius.pill,
        paddingHorizontal: theme.space[3],
        paddingVertical: theme.space[1],
      }}
      testID={testID}
    >
      <UiText style={{ color: theme.colors.brand }} variant="caption" weight={500}>
        {t('moon.estimate.zone', { letter: t(`moon.estimate.letters.${LETTER_KEY[zone]}`) })}
      </UiText>
    </View>
  );
}
