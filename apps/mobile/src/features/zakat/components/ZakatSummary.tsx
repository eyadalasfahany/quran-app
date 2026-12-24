import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useLocale } from '@/core/i18n';
import { UiText, V2Card } from '@/shared/ui';

import type { Madhhab, ZakatResult } from '../data/types';
import { currencyUnit, formatAmount } from '../utils/format-money';

import { ZakatDueBox } from './ZakatDueBox';
import { ZakatLineItem } from './ZakatLineItem';
import { ZakatSummaryRow } from './ZakatSummaryRow';

/**
 * The live summary: the totals, the zakat (due now, or expected when the year completes), the amounts that wait for
 * receipt or sale, the ones no zakat is due on, the ones the sources do not settle, and the one-line notes.
 */
export function ZakatSummary({
  result,
  madhhab,
  hawlComplete,
}: {
  result: ZakatResult;
  madhhab: Madhhab;
  hawlComplete: boolean | null;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const unit = currencyUnit(result.currency, locale);
  const money = (value: number) => `${formatAmount(value, locale)} ${unit}`;
  const due = hawlComplete === true ? result.dueNow : result.expectedAtHawl;
  const belowNisab = result.reachesNisab === false && result.nisab !== null;

  return (
    <V2Card style={{ gap: 12 }} testID="zakat-summary">
      <ZakatSummaryRow label={t('zakat.summary.total')} value={money(result.totalAssets)} />
      {result.deducted > 0 ? <ZakatSummaryRow label={t('zakat.summary.deducted')} value={`−${money(result.deducted)}`} /> : null}
      <ZakatSummaryRow label={t('zakat.summary.zakatable')} strong value={money(result.zakatable)} />
      {result.reachesNisab === null ? (
        <UiText variant="body" weight={600}>
          {`${t('zakat.summary.needPrice')}. ${t('zakat.summary.needPriceNote')}`}
        </UiText>
      ) : (
        <ZakatDueBox
          label={hawlComplete === true ? t('zakat.summary.dueNow') : t('zakat.summary.expected')}
          note={hawlComplete === true ? undefined : t('zakat.summary.expectedNote')}
          testID="zakat-due"
          value={money(due)}
        />
      )}
      {belowNisab ? (
        <UiText tone="muted" variant="caption">
          {t('zakat.summary.belowNisab', { nisab: money(result.nisab?.amount ?? 0) })}
        </UiText>
      ) : null}
      {result.dueLater.length > 0 ? (
        <Group title={t('zakat.summary.dueLater')}>
          {result.dueLater.map((item) => (
            <ZakatLineItem currency={result.currency} item={item} key={`${item.input}-${item.rule}`} madhhab={madhhab} />
          ))}
        </Group>
      ) : null}
      {result.excluded.length > 0 ? (
        <Group note={t('zakat.summary.excludedNote')} title={t('zakat.summary.excluded')}>
          {result.excluded.map((item) => (
            <ZakatLineItem currency={result.currency} item={item} key={`${item.input}-${item.rule}`} madhhab={madhhab} />
          ))}
        </Group>
      ) : null}
      {result.unsettled.length > 0 ? (
        <Group note={t('zakat.summary.unsettledNote')} title={t('zakat.summary.unsettled')}>
          {result.unsettled.map((item) => (
            <ZakatLineItem currency={result.currency} item={item} key={`${item.input}-${item.rule}`} madhhab={madhhab} />
          ))}
        </Group>
      ) : null}
      <UiText tone="muted" variant="caption">
        {t('zakat.summary.lunarYear')}
      </UiText>
      <UiText tone="muted" variant="caption">
        {t('zakat.disclaimer')}
      </UiText>
    </V2Card>
  );
}

function Group({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <UiText variant="subhead" weight={600}>
        {title}
      </UiText>
      {children}
      {note ? (
        <UiText tone="muted" variant="caption">
          {note}
        </UiText>
      ) : null}
    </View>
  );
}
