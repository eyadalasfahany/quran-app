import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Divider, UiText, V2Card } from '@/shared/ui';

import type { Madhhab } from '../data/types';

import { ZakatCardHeader } from './ZakatCardHeader';

const INFO = { ios: 'info.circle', android: 'info' } as const;

/** What the madhhab says about al-Fitr: the amount, the value in money and who pays, with the source line (ADR 0145). */
export function ZakatFitrNotice({ madhhab }: { madhhab: Madhhab }) {
  const { t } = useTranslation();
  const source = madhhab === 'egypt' ? t('zakat.notice.source.egypt') : t('zakat.notice.source.zuhayli');

  return (
    <V2Card style={{ gap: 10 }} testID="zakat-fitr-notice" variant="gold">
      <ZakatCardHeader icon={INFO} title={t(`zakatFitr.notice.title.${madhhab}` as never)} total={null} />
      <View style={{ gap: 2 }}>
        <UiText variant="body">{`• ${t(`zakatFitr.notice.${madhhab}.amount` as never)}`}</UiText>
        <UiText variant="body">{`• ${t(`zakatFitr.notice.${madhhab}.value` as never)}`}</UiText>
        <UiText variant="body">{`• ${t(`zakatFitr.notice.${madhhab}.who` as never)}`}</UiText>
      </View>
      <Divider />
      <UiText tone="muted" variant="caption">
        {source}
      </UiText>
    </V2Card>
  );
}
