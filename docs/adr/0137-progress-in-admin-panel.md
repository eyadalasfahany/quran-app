# 0137 — Readers' progress in the admin panel

Date: 2026-12-22 · Status: **proposed**, nothing built. Plan: `docs/plans/progress-dashboard.md` §4. Would amend ADR 0027
(personal activity stays on the phone), 0103 decision 4 and 0134 decision 3 (numbers only in the panel).

## Context

The developer wants to follow readers' progress from the admin panel, using the attestation ids. Those identify an install
on iPhone only; Android gives none. The activity shows religious practice, and the privacy policy says it is not stored on
our server.

## Proposed decision

1. **Explicit consent**, off by default, separate from «أخبار طيبة».
2. **Daily totals only**: no surah, page, dhikr or hadith, no location, no push token.
3. **A separate keyed hash of the install id**, never joined with fiqh or push data. Attestation only proves the request.
4. **Totals in the panel**, with groups under 10 readers hidden.
5. **Deleted** when switched off or cleared; after 13 months; and after 180 days unseen.

## Open

Consent or everyone, totals or one row per install, and which release (plan §4, A1 to A3).
