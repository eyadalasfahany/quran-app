# Plan: «أخبار طيبة», notifications to everyone who agrees

Date: 22 Dec 2026 · Status: **approved (developer, 22 Dec 2026); server part live on `main` since 22 Dec 2026, app part on `cursor/store-1-0-8-5706`, not yet in a build** · ADR: `docs/adr/0134-broadcast-notifications.md` (accepted)

Developer, 22 Dec 2026: send notifications to the app's users, see how many can be reached on the admin dashboard, keep
only their tokens and no user data, and ask in a small sheet rather than a card.

## What the reader sees

1. **A small sheet, once.** Title «أخبار طيبة»; text «هل تريد أن تصلك أخبار طيبة وجديدها؟ يمكنك إيقافها متى شئت من
   الإعدادات.»; buttons «نعم» and «لا، شكرًا». Closing the sheet counts as no. It never returns by itself.
2. **When.** On one of the five main tabs, never during onboarding or the first session after installing, and only when
   no other popup is open or waiting (force update, app update, tab intro, «ما الجديد»). If «ما الجديد» showed this
   session, the sheet waits for the next one.
3. **A switch in Settings**, «أخبار طيبة», off until the reader says yes. This is the way out Apple requires.
4. **A message** opens the app, or a chosen screen (the same destinations as «ما الجديد», ADR 0103).

| Phone permission today | On «نعم» |
|---|---|
| Already allowed (prayer or azkar reminders) | Nothing more to accept; the phone is registered |
| Never asked | The system asks once; if refused, the switch stays off |
| Blocked | The sheet is not shown. The Settings switch explains it and opens the phone's settings |

Reminders are scheduled on the phone and are not affected by any of these answers. Phones on 1.0.5 never send a token:
they count only after updating and saying yes.

## What the server keeps

One table, `push_subscriptions`:

| Column | Why |
|---|---|
| `id` | Key |
| `token`, unique | The address of the phone for Expo |
| `platform` (`ios`, `android`) | The split on the dashboard |
| `locale` (`ar`, `en`) | Sends the right language |
| `last_seen_at` | Removes phones not seen for 180 days |

No name, account, install id, IP address, app version, location, activity or link to a fiqh question. The `devices` table
in spec §5 stays unbuilt: it links to accounts and holds more than this needs.

## API

Both calls carry the token in the body, never in the URL, and it is never logged.

- `PUT /api/v1/push-subscription` `{ token, platform, locale }` → 204. Adds the phone or refreshes its language and date.
- `DELETE /api/v1/push-subscription` `{ token }` → 204, also when the token is unknown.
- Token format is checked and both routes have a per-address limit. Someone could still register invented tokens; Expo
  rejects them at the first send and they are removed, so the count is an estimate until then.

## App

- The choice is saved on the phone first, then sent. Offline, the change waits and is retried on the next open, so
  turning it off is never lost.
- An agreed phone refreshes at most once a week, and when its token or the app language changes.
- «Clear all local data» also removes the subscription.
- New Android channel `news`, so a reader can mute news in the phone's settings without muting prayer times.
- Reused: the token call in `getFiqhPushToken.ts` (moved to shared code), the popup rules in `useAppPopupStore`, the
  sheet pattern of `IqamahOffsetSheet`, `SheetHeader`, `SettingsGroup`.
- No new package and no new native code beyond what the 1.0.8 builds already have.

## Admin

- **Dashboard:** reachable phones in total, then iPhone / Android and Arabic / English. Numbers only; no list of phones
  and no tokens on any page.
- **Notifications page:** title and text in Arabic and English (all four required), destination, a preview, **Send test**
  (to one token the developer pastes from a development build) and **Send**, which first states how many phones will get it.
- **History:** each message with its date and the number accepted, failed and removed.

## Sending

- A queued job on the Horizon that already runs in the API container (ADR 0065). `QUEUE_CONNECTION` must be `redis` in
  production; to be checked before step 3.
- Expo's limits (docs read 22 Dec 2026): 100 messages a request, 600 a second, 4 KB a message.
- A group that fails halfway is not sent again: missing a news message is better than receiving it twice. Only a clear
  refusal (429) is retried, with a pause.
- Receipts are read after about 15 minutes. `DeviceNotRegistered` removes the phone.
- A message can be sent once; a second click does nothing.

## Privacy and stores

A token is a device identifier even with nothing beside it.

- **Privacy policy**, Arabic and English: new part in «What we collect» (token, platform, language, last-seen date;
  purpose; how to stop; 180 days), and Expo, Apple and Google as the delivery services.
- **App Store privacy and Play Data safety:** declare a device identifier, optional. Answers drafted for the developer,
  who submits them.
- Apple guideline 4.5.4: promotional notifications need explicit consent in the app and a way to opt out in the app.

## Steps

1. Frames: the sheet (light, dark, English, large text), the Settings row, the admin dashboard and message page.
2. API: table, two endpoints, cleanup, contract. Tests: add, refresh, remove, unknown token, bad token, limit, no token in logs.
3. Admin and sending. Tests: language per phone, groups of 100, dead tokens removed, a second click, failure halfway,
   panel closed to non-admins.
4. App: sheet, switch, sync. Tests: each permission state, shown once, popup order, offline on and off, Arabic and
   English, accessibility.
5. Privacy policy live, then the API and admin on `main`. The app part goes on `cursor/store-1-0-8-5706`.
6. Real phones: say yes, see the count go up, receive a test, tap it, turn it off, see the count go down.
7. Store forms, then release.

## Decisions (developer, 22 Dec 2026: all three as recommended)

| Question | Decision |
|---|---|
| Release with 1.0.8, or later as an update? | With 1.0.8, so counting starts with that version |
| Remove phones not seen for 180 days? | Yes |
| Scheduled sending and choosing groups of readers? | Not now; send to everyone who agreed |
