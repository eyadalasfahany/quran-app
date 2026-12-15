type WeekInfo = { firstDay: number }; // 1 = Monday … 7 = Sunday (ISO-style, as in Intl)
type LocaleWithWeekInfo = { getWeekInfo?: () => WeekInfo; weekInfo?: WeekInfo };

function languageOf(locale: string): string {
  return (locale.split(/[-_]/)[0] ?? '').toLowerCase();
}

/**
 * The first day of the week for a locale, 0 = Sunday … 6 = Saturday (ADR 0118). Taken from the locale's week data
 * (`Intl.Locale`). When that is unavailable, Arabic starts on Saturday and everything else on Sunday.
 */
export function firstDayOfWeek(locale: string): number {
  try {
    const intlLocale = new Intl.Locale(locale) as unknown as LocaleWithWeekInfo;
    const info = intlLocale.getWeekInfo?.() ?? intlLocale.weekInfo;
    if (info !== undefined && typeof info.firstDay === 'number') {
      return info.firstDay % 7;
    }
  } catch {
    // Fall through to the language fallback.
  }
  return languageOf(locale) === 'ar' ? 6 : 0;
}
