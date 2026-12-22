# 0132 — A push notification when a fiqh answer is ready

Date: 2026-12-22 · Status: **proposed** (developer, 22 Dec 2026: «I want to have a notification when I ask and move
away from the app»). Plan: `docs/plans/fiqh-push-notifications.md`. Builds on ADR 0106 and 0131; amends ADR 0058 and
0103 («Taybah has no remote push») for fiqh answers only.

## Context

A fiqh answer takes 30–90 s, and a suspended app can't poll. Only the fiqh service knows when a run ends.

## Decision (proposed)

1. The app sends its Expo push token and locale with a question; the token lives only with that run, in the fiqh
   service's memory, for at most an hour.
2. The fiqh service sends one push through Expo when the run is done or failed, with fixed text and no question or
   ruling in it, and a link to the run.
3. The app shows no banner for it while open; a tap opens that run.
4. iOS ships as an update (the store builds already have push rights and EAS has the APNs key); Android needs one store
   build with `googleServicesFile` back in `app.config.ts` (the Firebase project and keys exist).

## Consequences

- The first device identifier Taybah's servers see; the App Store privacy label and Play Data safety form are reviewed.
- Spec §13 and ADR 0058's «nothing needs Firebase» change when this is accepted.
