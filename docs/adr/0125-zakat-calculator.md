# 0125 — Zakat calculator

Date: 2026-12-21 · Status: **accepted / built** (21 Dec 2026) · Plan: `docs/plans/zakat-calculator.md`

## Context

Taybah needs a zakat calculator for savings, gold, silver, shares, trade assets and debts. The nisab uses a recent gold and silver price. The user picks one of four Sunni madhhabs, or Dar al-Ifta al-Misriyya, inside the calculator. Inputs are never stored. Only a Hijri date may be saved, with a local yearly reminder.

## Decisions

1. **Feature.** One screen at `/zakat`, a gold row in the Menu’s العبادة list (developer, 21 Dec 2026), redesign v2 frames. Calculation is a pure function over a fixed rules table in the app. Prices come from `GET /api/v1/zakat/prices`. The last snapshot is cached in MMKV (`zakat.prices`). Currency and madhhab are device preferences.

2. **Non-negotiable #6 exception (developer, 21 Dec 2026).** Madhhab notices are short summaries written from the named books, with no expert review. Each line shows its citation. No generated Quran, tafsir or hadith.

3. **Sources.** Main: Wahbah al-Zuhayli, *al-Fiqh al-Islami wa Adillatuh*, Dar al-Fikr, 10 volumes, 4th edition (zakat chapter, vol. 3). Fallback classical: al-Jaziri, *al-Fiqh 'ala al-Madhahib al-Arba'a*. Fallback modern assets: al-Qaradawi, *Fiqh al-Zakah* (not needed for the rows that shipped). Egypt option: only published Dar al-Ifta fatwas, cited by number and URL. A rule none of these settle is `unsettled` and is not added to the zakat.

4. **Egypt `combineGoldSilver`.** Saved gold and silver are added with cash and trade goods into one pool, checked against the gold nisab (developer, 21 Dec 2026). Worn jewellery stays exempt. Cash and trade goods were already added together (fatwa 8073). Saved gold is zakatable like bullion and cash (fatwa 3171). Fatwa 5961 names gold and silver bullion among zakatable wealth.

5. **Prices.** metals.dev is called only by `apps/api`. Key `METAL_PRICES_KEY` lives in API env. The app never calls the provider. Refresh every 8 hours. Terms allow display in a free mobile app, no attribution; no resale or competing API.

6. **Date-only save.** `user.db` table `zakat_date`, one row, Hijri year/month/day and `savedAt`. Local only (ADR 0027): no sync columns, no outbox. No amounts, inputs, madhhab or currency.

7. **Reminder.** Local notifications 3 days before and on the Hijri anniversary at 09:00. Body has no figures. Deeplink `/zakat`. Toggle on the calculator and the reminders hub.

8. **Release.** No native change expected; ships as an OTA update. API change ships with the OpenAPI contract.

## Consequences

- Spec §12 records the endpoint, cache, date table and reminder.
- Content plan lists metals.dev in the API catalog.
- Clearing personal data removes `zakat_date` and the reminder keys, and resyncs the zakat reminder so leftover notifications cancel.
