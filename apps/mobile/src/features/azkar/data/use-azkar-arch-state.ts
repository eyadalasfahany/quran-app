import { useTranslation } from 'react-i18next';

import type { Locale } from '@/core/i18n';

import { chooseAzkarArchState, categoryUnitProgress, type AzkarArchState } from './arch-state';
import { useAzkarNow } from './azkar-clock';
import { useAzkarCategories, useAzkarProgressSummaries, useContinueAzkar } from './hooks';
import { useTimeOfDayAzkarCategory } from './use-time-of-day';

/**
 * The index arch's Azkar state (ADR 0149 §2): the scope in progress, else this time of day's category. Hooks run in
 * every render; the choice itself is `chooseAzkarArchState`.
 */
export function useAzkarArchState(locale: Locale): AzkarArchState | null {
  const { t } = useTranslation();
  const now = useAzkarNow();
  const timeOfDay = useTimeOfDayAzkarCategory();
  const continueAzkar = useContinueAzkar(locale);
  const categories = useAzkarCategories(locale);
  const summaries = useAzkarProgressSummaries();

  const continued =
    continueAzkar === null
      ? null
      : {
          title: continueAzkar.scope.categoryId
            ? t(`azkar.categories.${continueAzkar.scope.categoryId}` as never)
            : continueAzkar.scope.occasion
              ? t(`azkar.occasions.${continueAzkar.scope.occasion}` as never)
              : t('azkar.reader.entryTitle'),
          completed: continueAzkar.completed,
          total: continueAzkar.scope.total,
          categoryId: continueAzkar.scope.categoryId,
          entryKey: continueAzkar.scope.entryKey,
        };

  const found = continued === null ? categories.find((category) => category.id === timeOfDay) : undefined;
  const category = found
    ? { id: found.id, title: t(`azkar.categories.${found.id}` as never) as string, ...categoryUnitProgress(found, summaries, now) }
    : null;

  return chooseAzkarArchState(continued, category);
}
