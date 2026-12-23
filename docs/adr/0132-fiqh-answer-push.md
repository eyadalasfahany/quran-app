# 0132 — A push notification when a fiqh answer is ready

Date: 2026-12-22 · Status: **accepted** (developer, 22 Dec 2026: «I want to have a notification when I ask and move
away from the app», then «you do everything» after the plan and its wording were put to him). Plan: `docs/plans/fiqh-push-notifications.md`. Builds on ADR 0106 and 0131; amends ADR 0058 and
0103 («Taybah has no remote push») for fiqh answers only.

## Context

A fiqh answer takes 30–90 s, and a suspended app can't poll. Only the fiqh service knows when a run ends.

## Decision

1. The app sends its Expo push token and locale with a question; the token lives only with that run, in the fiqh
   service's memory, for at most an hour.
2. The fiqh service sends one push through Expo when the run is done or failed. **Amended 22 Dec 2026** (developer: «I
   want the notification to have some of the agent's answer, not the static one»): a finished answer shows the start of
   its machine summary, the one whose every sentence passed the citation check and the judge. Only whole sentences are
   sent (about 300 characters), because a cut sentence can lose the condition of a ruling. The title labels it
   «ملخص آلي، وليس فتوى». Without a summary, or after a failure, the text is fixed. The question is never sent. Its data is only `{ "route": "/fiqh" }`: the app already saves a running question and resumes it
   (`useFiqhChat`), so no run id is needed.
3. The app shows no banner for it while open; a tap opens the fiqh tab, which picks the run up again. The app reads the
   run once before it gives up, so an answer finished while the app was suspended is shown, not a timeout.
4. Released with 1.0.8, which is still in testing (1.0.5 is live on both stores, 22 Dec 2026). An iOS update reaches the
   1.0.8 test builds only when it is published from the 1.0.8 branch; it does not reach 1.0.5. Android needs one store
   build with `googleServicesFile` back in `app.config.ts` **and** `com.google.android.c2dm.permission.RECEIVE` taken
   out of the production `blockedPermissions`. Both change the Android fingerprint, so they land with that build and not
   before. The Firebase project is `taybah-441b2`; its service-account key is the FCM V1 key on EAS since 22 Dec 2026
   (the key there before, from `parallel-508615`, was the Play submit key and could not send).
5. The app gets the token first and asks for permission only when it has one, so an Android build without Firebase never
   shows a prompt that would do nothing. A reader who refused is not asked again.
   Android 13+ reports «never asked» and «refused once» alike, so the app remembers that the fiqh question has asked
   (`fiqh.pushAsked`); a reader who refused another prompt there can be asked once more (22 Dec 2026).

## Consequences

- Part of the answer now passes through Expo, Apple and Google, and can show on a locked phone. The phone's own setting for
  notification previews hides it. The phone may still shorten a long text on its lock screen.
- The first device identifier Taybah's servers see; the App Store privacy label and Play Data safety form are reviewed.
- Spec §13 and ADR 0058's «nothing needs Firebase» change when this is accepted.
