import { CalculationMethod, Madhab, HighLatitudeRule, Rounding, type Coordinates, type CalculationParameters } from 'adhan';

import { toHijri } from '@/features/hijri/data/hijri-date';

export type PrayerMethodId =
  | 'UmmAlQura'
  | 'Egyptian'
  | 'Dubai'
  | 'Qatar'
  | 'Kuwait'
  | 'Turkey'
  | 'NorthAmerica'
  | 'Singapore'
  | 'Karachi'
  | 'MuslimWorldLeague';

const METHOD_BY_COUNTRY: Record<string, { method: PrayerMethodId; hanafiAsr: boolean }> = {
  SA: { method: 'UmmAlQura', hanafiAsr: false },
  EG: { method: 'Egyptian', hanafiAsr: false },
  AE: { method: 'Dubai', hanafiAsr: false },
  QA: { method: 'Qatar', hanafiAsr: false },
  KW: { method: 'Kuwait', hanafiAsr: false },
  TR: { method: 'Turkey', hanafiAsr: false },
  US: { method: 'NorthAmerica', hanafiAsr: false },
  CA: { method: 'NorthAmerica', hanafiAsr: false },
  SG: { method: 'Singapore', hanafiAsr: false },
  MY: { method: 'Singapore', hanafiAsr: false },
  BN: { method: 'Singapore', hanafiAsr: false },
  ID: { method: 'Singapore', hanafiAsr: false },
  PK: { method: 'Karachi', hanafiAsr: true },
  IN: { method: 'Karachi', hanafiAsr: true },
  BD: { method: 'Karachi', hanafiAsr: true },
  AF: { method: 'Karachi', hanafiAsr: true },
};

const FALLBACK = { method: 'MuslimWorldLeague' as const, hanafiAsr: false };

/** The calculation method for an ISO 3166-1 alpha-2 country code; unknown or missing codes use the Muslim World League (ADR 0117). */
export function methodForCountry(iso: string | null | undefined): { method: PrayerMethodId; hanafiAsr: boolean } {
  return METHOD_BY_COUNTRY[(iso ?? '').toUpperCase()] ?? FALLBACK;
}

/**
 * The adhan parameters for a place and day; the high-latitude rule is set per place (ADR 0117). Umm al-Qura adds 30
 * minutes to Isha in Ramadan (ADR 0150). The Hijri adjustment is left out on purpose (ADR 0043 B2).
 */
export function prayerParams(coordinates: Coordinates, iso: string | null | undefined, date: Date): CalculationParameters {
  const { method, hanafiAsr } = methodForCountry(iso);
  const params = CalculationMethod[method]();
  params.madhab = hanafiAsr ? Madhab.Hanafi : Madhab.Shafi;
  params.highLatitudeRule = HighLatitudeRule.recommended(coordinates);
  if (method === 'UmmAlQura' && toHijri(date, 0)?.month === 9) {
    params.ishaInterval = 120;
  }
  // Seconds are dropped in `timesFor` (developer, 15 Dec 2026), so adhan must not round first.
  params.rounding = Rounding.None;
  return params;
}
