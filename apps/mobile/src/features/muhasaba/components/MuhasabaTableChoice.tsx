import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText, V2Card, V2PillButton } from '@/shared/ui';

import type { MuhasabaTable } from '../data/settings';

/** Asked once, above the first day: his men's or women's table. It goes once chosen, and the choices screen changes it. */
export function MuhasabaTableChoice({ onChoose, testID = 'muhasaba-table' }: { onChoose: (table: MuhasabaTable) => void; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <V2Card style={{ gap: theme.space[3] }} testID={testID}>
      <View style={{ gap: 2 }}>
        <UiText accessibilityRole="header" style={{ fontSize: 20, lineHeight: 30 }} variant="displaySm">
          {t('muhasaba.tableChoice.title')}
        </UiText>
        <UiText tone="muted" variant="caption">
          {t('muhasaba.tableChoice.body')}
        </UiText>
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <V2PillButton chevron={false} fullWidth label={t('muhasaba.setup.men')} onPress={() => onChoose('men')} testID={`${testID}-men`} />
        </View>
        <View style={{ flex: 1 }}>
          <V2PillButton chevron={false} fullWidth label={t('muhasaba.setup.women')} onPress={() => onChoose('women')} testID={`${testID}-women`} />
        </View>
      </View>
    </V2Card>
  );
}
