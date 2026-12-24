# ADR 0117 — Prayer calculation method follows the user's country

| | |
|---|---|
| **Date** | 2026-12-15 |
| **Status** | **Accepted** (developer, 15 Dec 2026) |
| **Amends** | ADR 0030 (fixed Umm al-Qura method, Shafi'i Asr), `docs/plans/phase-5.md` D2 |

## Context

ADR 0030 fixed one method for every user: Umm al-Qura for Fajr and Isha, Shafi'i Asr. Umm al-Qura is the official method in Saudi Arabia only. Elsewhere it gives times that differ from the ones local mosques announce. On 15 Dec 2026 the developer found our times wrong next to the Bilal app. In Cairo on that date Umm al-Qura gives Fajr 05:15 and Isha 18:27, while the Egyptian General Authority method gives 05:11 and 18:20. Umm al-Qura sets Isha a fixed 90 minutes after Maghrib, so the gap grows far from Makkah.

## Decision

- **The method is picked automatically from the country of the prayer location.** There is still no picker (ADR 0030's "no configuration" stays).
  - Saudi Arabia: Umm al-Qura.
  - Egypt: Egyptian General Authority.
  - UAE: Dubai. Qatar: Qatar. Kuwait: Kuwait.
  - Turkey: Diyanet (`Turkey`).
  - US and Canada: ISNA (`NorthAmerica`).
  - Singapore, Malaysia, Brunei and Indonesia: `Singapore`.
  - Pakistan, India, Bangladesh and Afghanistan: Karachi, **with Hanafi Asr**. Everywhere else keeps Shafi'i Asr.
  - Every other country, and an unknown country: Muslim World League.
  - **Iran uses the fallback, never the `Tehran` method**, which is the Shia calculation (developer rule: Sunni only).
- **Seconds are dropped, never rounded (developer, 15 Dec 2026).** `adhan` computes with `Rounding.None` and `timesFor` cuts each time to its minute, so Heliopolis Asr at 14:37:53 shows and fires at 14:37, as in the Bilal app. A time can show up to 59 s before the exact instant; the developer accepted this.
- **High latitudes:** every method applies `HighLatitudeRule.recommended(coordinates)` from `adhan`, so Fajr and Isha stay defined in summer far north.
- **Where the country comes from, offline-first:**
  - A manual city carries its ISO code in `assets/salah/cities.json`.
  - GPS: one `expo-location` reverse geocode in the background when the saved place changes, or when no country is stored yet.
  - The code is kept in MMKV (`salah.countryCode`). `timesFor` reads only that stored value, so the screens, adhan notifications, widgets, Azkar and Friday reminders all use the same method, and no network call is on the path of a time.
  - Until a country is known, the fallback applies.
- **A country change re-plans the adhan notifications** (location keys and the schedule fingerprint include it).
- `adhan` 4.4.6 is unchanged. No native change: the update ships OTA.

## Consequences

- Users outside Saudi Arabia see their local authority's times. Saudi users see no change.
- A traveller's method updates when the background geocode succeeds, which needs the network once per new place.
- Not done: a manual method picker, per-prayer minute adjustments, and Ramadan's extra 30 minutes for Umm al-Qura Isha (added by ADR 0150). Each is a later decision.
