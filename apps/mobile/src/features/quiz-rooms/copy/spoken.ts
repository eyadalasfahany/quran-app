import type { Locale } from '@/core/i18n';

/** What a screen reader hears for a row or a cell: its parts, with the language's own comma between them. */
export function spokenList(parts: readonly (string | null | undefined)[], locale: Locale): string {
  return parts.filter(Boolean).join(locale === 'ar' ? '، ' : ', ');
}
