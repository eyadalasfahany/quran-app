import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, UiText } from '@/shared/ui';

import type { KhatmaType } from '../data/model';
import { KHATMA_TYPE_ICONS } from '../khatma-type-icons';

/** The khatma's type as the v2 chip (ADR 0116): its icon and name in the gold ink on the chip fill. */
export function KhatmaTypeChip({ type, testID = 'khatma-type-chip' }: { type: KhatmaType; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <View
      style={{
        alignItems: 'center',
        alignSelf: 'flex-start',
        backgroundColor: theme.colors.chip,
        borderRadius: theme.radius.pill,
        flexDirection: 'row',
        flexShrink: 0,
        gap: theme.space[1],
        paddingHorizontal: theme.space[2],
        paddingVertical: 2,
      }}
      testID={testID}
    >
      <Icon color={theme.colors.goldInk} name={KHATMA_TYPE_ICONS[type]} size={theme.size.iconSm} />
      <UiText style={{ color: theme.colors.goldInk }} variant="label">
        {t(`khatma.type.${type}`)}
      </UiText>
    </View>
  );
}
