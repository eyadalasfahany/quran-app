# 0133 — Real device attestation for the fiqh assistant (App Attest, Play Integrity)

Date: 2026-12-22 · Status: **accepted** to build (developer, 22 Dec 2026: «create the attestation»). Completes ADR 0108 §2,
which shipped a stub. Ships in the 1.0.8 store builds: it adds a native package.

## Context

The app proves nothing today: it sends `stub:v1:<id it made itself>`, and production accepts it (ADR 0107). Anyone can make
new ids and pass the daily limit per device; only the daily spending cap holds.

## Decision

1. **Package:** `@expo/app-integrity` 58.0.2 (Expo, SDK 58). The question's `attestation` field keeps its shape; only the
   string in `assertion` is new:
   - iOS `appattest:v1:<key id>:<assertion, base64>`
   - Android `playintegrity:v1:<install id>:<token>`
2. **What is signed.** Both platforms bind the proof to the question: `fiqh:v1:<platform>:<id>:<question exactly as sent>`,
   where `<id>` is the key id or the install id. iOS signs that string; Android sends its SHA-256 (hex) as `requestHash`.
3. **iOS, once per install.** The app asks for a one-time challenge (`POST /fiqh/attestation/challenges`, 5 minutes, used
   once), has Apple attest a new key over it, and registers it (`POST /fiqh/attestation/keys`). Laravel does every check in
   Apple's «Validating apps that connect to your server» and stores the key id, public key and counter in
   `fiqh_attest_keys`. No question, address or push token is stored with it.
4. **iOS, every question.** The signature is checked with the stored key and the counter must grow (updated atomically), so a
   captured proof cannot be used again. That replaces a challenge per question and saves a round trip.
5. **Android, every question.** Laravel has Google decode the token and requires our package name, the same `requestHash`, a
   timestamp within 10 minutes, `PLAY_RECOGNIZED` and `MEETS_DEVICE_INTEGRITY`. Google clears the verdict of a token decoded
   twice, which stops replays. Google gives no stable device id, so the per-device limit counts the install id: a
   reinstall starts a new count. The spending cap still holds.
6. **The device id sent to the fiqh service** is derived as in ADR 0108, from the key id (iOS) or install id (Android).
7. **Roll-out.** The server accepts the stub and the real proofs together while `FIQH_ATTESTATION_ALLOW_STUB=true`. The live
   1.0.5 app knows only the stub. The app falls back to the stub when the device or store cannot give a proof. Once most
   readers have updated, the developer sets it to false. **Until then this measures, and does not protect.** After it,
   devices without App Attest or Google Play cannot ask, and are told so.
8. **Failures.** A refused proof is 403 `fiqh_device_untrusted`; the iOS app then makes a new key and tries once more. Google
   unreachable is 503, never a pass. While the stub is still allowed, the app then sends the stub, so a setup mistake
   does not stop readers: after a second refusal (iOS), a refusal (Android) or a 503 (Android).

## Setup

| What | Where |
|---|---|
| App Attest capability on `com.taybahapp.taybah` (on, checked 22 Dec) | Apple Developer; the entitlement is in `app.config.ts` |
| `FIQH_APPLE_TEAM_ID=585BAA38BA` (public: it is in every signed app) | Railway, API |
| Play Integrity API on, project «Taybah» `brave-market-513523-c9` (number `696732877641`) linked to the app (checked 22 Dec). It is not the Firebase project `taybah-441b2`, which only carries push | Google Cloud, Play Console |
| `FIQH_PLAY_INTEGRITY_SERVICE_ACCOUNT` (base64 of a service-account key made in the linked project) | Railway, API; never in the repo |

## Consequences

- The API stores a device key for the first time. The App Store privacy label and Play Data safety form must be reviewed.
- Google allows 10,000 checks a day by default; more needs a request.
- New server dependency: `spomky-labs/cbor-php` 3.5.0 (MIT, 5 Dec 2026), to read Apple's format.
- App Attest does not run on the iOS simulator: the stub is used there.

Sources: Apple «Validating apps that connect to your server»; Android «Play Integrity: standard requests, verdicts, setup»;
Expo «AppIntegrity» (read 22 Dec 2026).
