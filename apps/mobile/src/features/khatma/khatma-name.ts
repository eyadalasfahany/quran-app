import type { TFunction } from 'i18next';

import { formatNumber, type Locale } from '@/core/i18n';

import type { KhatmaPlan } from './data/model';

/** The khatma's own name, or its length («ختمة ٣٠ يومًا») when it has none. */
export function khatmaName(plan: Pick<KhatmaPlan, 'name' | 'durationDays'>, t: TFunction, locale: Locale): string {
  return (
    plan.name ??
    t('khatma.summary.planName', { count: plan.durationDays, formatted: formatNumber(plan.durationDays, locale) })
  );
}
