import type { components } from '@quran/api-contract';

/** The report as sent, without the proof and the pass (ADR 0137). */
export type ReportBody = Omit<components['schemas']['StoreUsageDailyReportRequest'], 'proof' | 'pass'>;

/**
 * The string the phone signs. It mirrors apps/api/app/Domains/Usage/Services/UsageCanonicalReport.php: the prefix, the date,
 * platform, every number, the four tier counts, the band, 1 or 0 for the two flags, then `:` and the badge ids sorted
 * by code unit, joined by commas.
 */
export function canonicalReport(report: ReportBody): string {
  const fields = [
    report.date,
    report.platform,
    report.pages,
    report.ayahs,
    report.reading_minutes,
    report.listening_minutes,
    report.tasbih,
    report.azkar_sessions,
    report.hadith_read,
    report.duas_read,
    report.badges.bronze,
    report.badges.silver,
    report.badges.gold,
    report.badges.platinum,
    report.streak_band,
    report.first_of_week ? 1 : 0,
    report.first_of_month ? 1 : 0,
  ];
  const ids = [...(report.badge_ids ?? [])].sort();
  return `usage:v1:${fields.join(':')}:${ids.join(',')}`;
}
