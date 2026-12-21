import { useTranslation } from 'react-i18next';
import { Fragment } from 'react';
import { View } from 'react-native';

import { UiText, V2Card } from '@/shared/ui';

import { NISAB_QUOTES, NOTICE_RULES } from '../data/madhhab-view';
import type { Madhhab } from '../data/types';

/** How one madhhab counts: its notice bullets, each with its page, and the book they come from. */
export function ZakatMadhhabNotice({ madhhab }: { madhhab: Madhhab }) {
  const { t } = useTranslation();
  const source = madhhab === 'egypt' ? t('zakat.notice.source.egypt') : t('zakat.notice.source.zuhayli');

  return (
    <V2Card accessibilityLabel={t(`zakat.notice.title.${madhhab}` as never)} testID="zakat-madhhab-notice" style={{ gap: 10 }}>
      <UiText variant="subhead" weight={600}>
        {t(`zakat.notice.title.${madhhab}` as never)}
      </UiText>
      <View style={{ gap: 4 }}>
        {NOTICE_RULES[madhhab].map((rule) => (
          <Fragment key={rule}>
            <UiText variant="body">
              {`• ${t(`zakat.notice.${madhhab}.${rule}` as never)}`}
            </UiText>
            {rule === 'nisabBasis'
              ? (NISAB_QUOTES[madhhab] ?? []).map((key) => (
                  <UiText key={key} variant="body">
                    {t(key as never)}
                  </UiText>
                ))
              : null}
          </Fragment>
        ))}
      </View>
      <UiText tone="muted" variant="caption">
        {source}
      </UiText>
    </V2Card>
  );
}
