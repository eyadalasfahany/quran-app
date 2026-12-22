# 0137 — Readers' progress in the admin panel, as totals

Date: 2026-12-22 · Status: **accepted** (developer, 22 Dec 2026: collect from everyone, Android too; totals only; after 1.0.8,
built on `main`, shipped by OTA, then `main` merged into the 1.0.8 branch). Amends ADR 0027 (activity stayed on the
phone). Keeps ADR 0103 decision 4 and ADR 0134 decision 3: the panel shows numbers only, nothing about one person.
Plan: `docs/plans/progress-dashboard.md` §4.

## Context

The developer wants to see how readers use the app and how the rewards work. The data shows religious practice, which
privacy law treats as sensitive, and every reader is counted without being asked. So the server must hold nothing that
belongs to one person.

## Decision

1. **Totals are added up on arrival.** The app sends one small report for each finished day. Laravel adds its numbers to
   that day's totals and does not store the report. There is no table with a row per reader, install or phone.
2. **What a report holds:** the date, platform, pages, ayahs, reading minutes, listening minutes, tasbih, Azkar sessions, hadith and
   duas read, badges earned by tier, the streak as a band (0, 1–6, 7–29, 30–99, 100+), and whether it is the first
   report of that week and month (so weekly and monthly readers can be counted without an id). Never a surah, page
   number, dhikr, hadith, note, location, push token or text.
3. **Counting once.** To stop a retry counting twice, the server keeps `sha256(pepper, "usage", date, install id)` for as
   long as that day can still be reported (15 days), then deletes it. The date is inside the hash, so two days of one phone cannot be linked, and the hash matches
   nothing in the fiqh or notification tables. The install id is never stored or logged.
4. **Attestation, both platforms, about once a month.** (Developer: «not call too much, like saving in cache».) A 1.0.8 build
   proves itself once with App Attest (iPhone) or Play Integrity (Android). The server answers with a signed pass, valid
   25 to 35 days (spread, so phones do not all renew together); the app stores it and sends it with each report. The pass
   is an HMAC over the install id and its expiry, so **the server stores nothing**, and the iPhone key is checked but not
   kept: signing every report would have needed a key row for every iPhone. Google allows 10,000 checks a day for the
   whole app, shared with the fiqh assistant; one a month per phone leaves room for about 300,000 Android readers.
   When a check fails the report still counts, as unproven. Builds before 1.0.8 send the stub, which this endpoint
   always accepts, also after the fiqh stub is turned off. Totals are kept per platform and proof.
   **Each badge is counted too** (developer, 22 Dec 2026): the report lists the badges earned that day and the panel
   shows how many readers earned each one, never which reader. A dhikr badge is sent by its count only, not its dhikr.
5. **Small groups:** any figure that comes from fewer than 10 reports shows as «أقل من ١٠».
6. **Offline first:** reports wait on the phone (at most 14 days) and are sent in the background, never on a tap. The first
   day reported is the day this version first runs: nothing from before it is sent, not even the Azkar sessions the first
   launch fills in.
7. **«مسح كل البيانات»** drops reports not yet sent. Totals already added cannot be taken back, because the server cannot
   tell whose they were; the privacy policy says so.
8. **Before the first report is sent:** the privacy policy (Arabic and English) says what is counted, and the App Store privacy
   answers and the Play Data safety form are updated.

## Consequences

- No list of readers and no history of one reader, by design. That would need a new ADR and consent.
- The privacy policy's sentence that reading data stays on the device changes to: the details stay on the device, and only
  daily totals are counted.
- Legal review of counting without asking, for readers in the EU, stays with the developer.
