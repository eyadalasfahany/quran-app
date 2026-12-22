import type { TFunction } from 'i18next';

import { formatNumber, type Locale } from '@/core/i18n';

import type { BadgeDef, BadgeFamily } from './data/catalog-types';
import type { BadgeView } from './state/contract';
import { isTranslationKey } from './translation-key';

const PAGE_FAMILIES: readonly BadgeFamily[] = ['pages.total', 'pages.day'];

/** The values the badge's i18n keys read: the plural count, the formatted number, a name. */
function valuesOf(t: TFunction, locale: Locale, def: BadgeDef): Record<string, string | number> {
  const { text } = def;
  const values: Record<string, string | number> = {};
  if (text.count !== undefined) {
    values.count = text.count;
    values.formatted = formatNumber(text.count, locale);
  }
  if (text.number !== undefined) {
    values.number = formatNumber(text.number, locale);
    values.formatted = formatNumber(text.number, locale);
  }
  if (text.nameKey !== undefined && isTranslationKey(text.nameKey)) {
    values.name = t(text.nameKey);
  } else if (text.name !== undefined) {
    values.name = text.name;
  }
  return values;
}

/** The catalog's key when the copy has it; an unknown key reads as empty, and the catalog test refuses it first. */
function keyed(key: string, t: TFunction, locale: Locale, def: BadgeDef): string {
  if (!isTranslationKey(key)) {
    return '';
  }
  return String(t(key, valuesOf(t, locale, def)));
}

/** The badge's title in the reader's language. */
export function badgeTitle(t: TFunction, locale: Locale, def: BadgeDef): string {
  return keyed(def.text.ownNameKey ?? def.text.titleKey, t, locale, def);
}

/** What to do or what was done. A badge with a name of its own states its exact number first. */
export function badgeDescription(t: TFunction, locale: Locale, def: BadgeDef): string {
  const description = keyed(def.text.descriptionKey, t, locale, def);
  return def.text.ownNameKey === undefined ? description : `${keyed(def.text.titleKey, t, locale, def)}. ${description}`;
}

/** The goal in a few words, for a row: the exact number of a badge with a name of its own, else what to do. */
export function badgeGoal(t: TFunction, locale: Locale, def: BadgeDef): string {
  return keyed(def.text.ownNameKey === undefined ? def.text.descriptionKey : def.text.titleKey, t, locale, def);
}

/** «حصلت عليه» / «لم تحصل عليه بعد», for the row's label and for screen readers. */
export function badgeStatusLabel(t: TFunction, state: BadgeView['state']): string {
  if (state === 'earned') {
    return t('rewards.screen.earned');
  }
  return t('rewards.screen.locked');
}

/**
 * The progress of a badge in words. The pages families say the unit with the numbers («قرأت ٩٢ من ١٠٠ صفحة»); the rest
 * say only «٢٦ من ٣٠».
 */
export function progressLabel(t: TFunction, locale: Locale, view: BadgeView): string {
  const { value, target } = view.progress;
  if (PAGE_FAMILIES.includes(view.def.family)) {
    return String(
      t('rewards.screen.pagesProgress', {
        count: target,
        value: formatNumber(value, locale),
        formatted: formatNumber(target, locale),
      }),
    );
  }
  return countLabel(t, locale, view);
}

/** The progress in numbers only, «٢٦ من ٣٠», where the unit is already beside it. */
export function countLabel(t: TFunction, locale: Locale, { progress }: BadgeView): string {
  return String(t('rewards.screen.ofTotal', { value: formatNumber(progress.value, locale), total: formatNumber(progress.target, locale) }));
}
