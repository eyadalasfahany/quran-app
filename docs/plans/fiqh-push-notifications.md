# Plan: a notification when a fiqh answer is ready

Date: 22 Dec 2026 · Status: **approved, being built** · ADR: `docs/adr/0132-fiqh-answer-push.md` (accepted)

> **Changed while building (22 Dec 2026):** the push carries no run id (the app already saves and resumes a running
> question); the EAS key was the Play submit key and was replaced by one from `taybah-441b2`, the project of the Mac's
> `google-services.json`; Android also needs `com.google.android.c2dm.permission.RECEIVE` unblocked in production;
> `EXPO_ACCESS_TOKEN` is optional (only with Expo's enhanced push security). 1.0.8 is still in testing
> and 1.0.5 is live, so the feature reaches readers with the 1.0.8 release. The ADR wins where the text below differs.

Developer, 22 Dec 2026: «I want to have a notification when I ask and move away from the app».

## Why a local notification can't do it

An answer takes about 30–90 s. When the reader leaves the app, iOS suspends it within seconds and Android soon after, so
polling stops and the app can't know when the answer is done. Background tasks (`expo-background-task`) run at the
system's choice, at most every 15 minutes. Only the server knows the moment, so the notification has to be a **remote
push** sent when the run finishes.

## What exists today (checked 22 Dec 2026)

| | iOS | Android |
|---|---|---|
| Push rights in the store build | The `expo-notifications` plugin adds `aps-environment` to every iOS build, so 1.0.5 and 1.0.8 should have it (to confirm on a phone: the token call either succeeds or fails) | Not in the current builds: the Firebase project and key exist (developer, 22 Dec 2026), but `googleServicesFile` was taken out of `app.config.ts` on 4 Nov (`d5c56af2`, ADR 0058), so the builds since then carry no Firebase config |
| Push key on EAS | An APNs key (`97GCHC3RCR`) for `com.taybahapp.taybah` | A Firebase V1 service-account key (project `parallel-508615`); a legacy entry points at project `taybah-441b2`; the `google-services.json` on the developer's Mac must be from the same project as the V1 key |
| Can it ship as an update? | **Yes**, if the token call works on a 1.0.8 phone | **No**: one store build with `googleServicesFile: './google-services.json'` back in `app.config.ts` (the file stays git-ignored, on the developer's Mac) |

The API stores no fiqh run: every poll is passed through to the fiqh service, which keeps finished runs for an hour.
The app keeps its chat only in memory (no saved runs).

## Design

1. **Token with the question.** When the reader asks a question, the app gets its Expo push token
   (`getExpoPushTokenAsync`, project id from `app.config.ts`) and sends it with the question:
   `POST /api/v1/fiqh/questions` gains an optional `push_token` (`ExponentPushToken[…]`) and `locale` (`ar` | `en`).
   No account, no device table: the token lives only with that run.
2. **The fiqh service sends the push** the moment the run is `done` or `failed`, through Expo's push API
   (`https://exp.host/--/api/v2/push/send`, with the access token from an `EXPO_ACCESS_TOKEN` variable on fiqh-agent).
   It holds the token in the run's memory and forgets it when the push is sent. One push per run, never a retry storm
   (one retry on 5xx, then drop). The API passes `push_token` through like the question.
   Not chosen: the API sending it. The API would have to watch every run itself (it has no queue or run table for fiqh),
   or the fiqh service would have to call the API back.
3. **What the push says.** No question text and no ruling: the question goes to Expo, Apple and Google, and nothing
   religious is generated. Fixed strings in the reader's language, kept in the fiqh service next to its other fixed lines:
   - title «طيبة», body «إجابة سؤالك جاهزة» (en: "Your answer is ready")
   - failure: «تعذّر إكمال الإجابة، اسأل مرة أخرى» (en: "We couldn't finish the answer. Please ask again.")
   - `data: { "route": "/fiqh", "run": "<run id>" }`, Android channel `fiqh` (new, default importance).
4. **Only when the reader has left.** The app shows nothing for this push while it's open (`setNotificationHandler`
   returns no banner for `data.run` when the app is active), because the answer is already on screen.
5. **Tap opens the answer.** `/fiqh` joins the notification route allowlist (`reminder-deeplink.ts`). With `run`, the
   fiqh screen reopens that run: it polls `GET /fiqh/questions/{run}` and shows the turn (the run's answer carries its
   question). If the app was killed in the background, the chat is rebuilt from that one run. After an hour the run is
   gone and the screen shows the existing error state.
6. **Permission.** If the reader has never been asked, the system prompt appears the first time they ask a question
   (in context, as the HIG asks). If they refused, nothing is asked again and no token is sent; the answer still works.
   No new frame is needed for the system prompt; if the developer wants a line under the progress («سنُنبّهك حين تجهز
   الإجابة»), that needs a frame.
7. **Privacy.** The push token is a device identifier sent to our server and to Expo. It's kept only in the fiqh
   service's memory, at most an hour, and never logged or stored. Still, the App Store privacy label and the Play Data
   safety form ("No data collected") must be reviewed by the developer before release.

## Steps

| # | Step | Ships as |
|---|---|---|
| 1 | Fiqh service: `push_token`/`locale` on the run, `core/answer_push.py` (one class) sends through the shared retry, tests with a fake sender | Railway deploy |
| 2 | API: optional `push_token` (regex `^ExponentPushToken\[[A-Za-z0-9_-]+\]$`) and `locale` validated and passed through; contract regenerated; Pest tests | Railway deploy |
| 3 | App: token + permission on ask, foreground suppression, `/fiqh` route with `run`, reopen a run from a tap; tests | OTA (iOS works if step 0 passes) |
| 0 | On a 1.0.8 iPhone, confirm `getExpoPushTokenAsync` returns a token (a dev-menu-free check: the app logs whether it got one in step 3's first update) | — |
| 4 | Android: put `googleServicesFile` back in `app.config.ts` (production only, as before 4 Nov), check the Mac's `google-services.json` and the EAS V1 key are the same Firebase project, build | Store build |
| 5 | Docs: spec §13 (remote push now exists for fiqh), ADR 0132 accepted, privacy labels | — |

## Decisions for the developer

1. Approve sending the device push token with a question (and reviewing the privacy label and Data safety form).
2. Putting `googleServicesFile` back for the next Android store build (ADR 0058 removed it), and which Firebase
   project the Mac's `google-services.json` belongs to (the EAS V1 key is `parallel-508615`).
3. The push wording above, and whether to add the line under the progress (needs a frame).
