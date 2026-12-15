import { CalculationMethod, Madhab, HighLatitudeRule, Rounding, type Coordinates, type CalculationParameters } from 'adhan';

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

/** The calculation method for an ISO 3166-1 alpha-2 country code; unknown or missing codes use the Muslim World League (ADR 0116). */
export function methodForCountry(iso: string | null | undefined): { method: PrayerMethodId; hanafiAsr: boolean } {
  return METHOD_BY_COUNTRY[(iso ?? '').toUpperCase()] ?? FALLBACK;
}

/** The adhan parameters for a place, from its country; the high-latitude rule is set per place (ADR 0116). */
export function prayerParams(coordinates: Coordinates, iso: string | null | undefined): CalculationParameters {
  const { method, hanafiAsr } = methodForCountry(iso);
  const params = CalculationMethod[method]();
  params.madhab = hanafiAsr ? Madhab.Hanafi : Madhab.Shafi;
  params.highLatitudeRule = HighLatitudeRule.recommended(coordinates);
  // Seconds are dropped in `timesFor` (developer, 15 Dec 2026), so adhan must not round first.
  params.rounding = Rounding.None;
  return params;
}
