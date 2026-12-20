import type { Href } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { formatNumber, useLocale } from '@/core/i18n';
import { useAzkarAvailable, useContinueAzkar } from '@/features/azkar/data';
// Imported from its file, so screens that mock the data index keep it.
import { timeOfDayAzkarCategory } from '@/features/azkar/data/time-of-day';
import { azkarHref } from '@/features/azkar/routes';
import { usePrayerLocation, useTodayTimes } from '@/features/salah/hooks';
import type { IconName } from '@/shared/ui';

import { MENU_ICON } from '../menu-icons';

export type MenuResume = {
  caption: string;
  title: string;
  preview: string;
  /** 0 to 1; undefined draws no bar. */
  progress?: number;
  href: Href;
  /** Figma: a sun for the morning Azkar, a moon for the evening Azkar, the Azkar mark for any other list. */
  icon: IconName;
};

export type AzkarMenuState = {
  /** Whether Azkar content is installed (ADR 0031 §10). Gates the Azkar cards and Favourites. */
  available: boolean;
  /**
   * The scope to continue, opened in the reader at its first incomplete unit. With nothing in progress it is the morning
   * or evening Azkar for this time of day, so the card always shows (as in Figma). Null only without that category.
   */
  resume: MenuResume | null;
};

/**
 * The menu's Azkar state. `resume` is the «تابع الأذكار» card: the last active scope with its count and bar, opened in
 * the Azkar reader, which resumes at the first incomplete unit. `useContinueAzkar` reads the content database; under
 * Jest that is mocked where a screen mounts this hook.
 */
export function useAzkarMenuPreview(): AzkarMenuState {
  const { t } = useTranslation();
  const locale = useLocale();
  const available = useAzkarAvailable();
  const { coords } = usePrayerLocation();
  const now = new Date();
  const times = useTodayTimes(coords, now);
  const continueAzkar = useContinueAzkar(locale, timeOfDayAzkarCategory(now, times));

  return useMemo((): AzkarMenuState => {
    if (!available || continueAzkar === null) {
      return { available, resume: null };
    }
    const { scope, completed } = continueAzkar;
    const title = scope.categoryId
      ? t(`azkar.categories.${scope.categoryId}` as never)
      : scope.occasion
        ? t(`azkar.occasions.${scope.occasion}` as never)
        : t('azkar.reader.entryTitle');
    const shown = Math.min(completed, scope.total);
    const href = scope.categoryId
      ? azkarHref.read(scope.categoryId)
      : scope.entryKey
        ? azkarHref.entry(scope.entryKey)
        : azkarHref.home;
    const occasion = scope.categoryId ?? scope.occasion;
    const icon = occasion === 'morning' ? MENU_ICON.sun : occasion === 'evening' ? MENU_ICON.moon : MENU_ICON.azkar;
    return {
      available,
      resume: {
        icon,
        caption: t('menu.continueAzkar.caption'),
        title,
        preview: t('menu.azkar.progress', { current: formatNumber(shown, locale), total: formatNumber(scope.total, locale) }),
        progress: scope.total === 0 ? 0 : shown / scope.total,
        href,
      },
    };
  }, [available, continueAzkar, locale, t]);
}
