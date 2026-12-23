import type { Locale } from '@/core/i18n/locale';

export function prayerFiqhLocalizedText(locale: Locale, ar: string, en: string): string {
  return locale === 'en' ? en : ar;
}

export function prayerFiqhOptionalText(locale: Locale, ar: string | null, en: string | null): string | null {
  const value = locale === 'en' ? en : ar;
  if (value === null || value.trim() === '') {
    return null;
  }
  return value;
}