# 0134 — «أخبار طيبة»: notifications to readers who agree

Date: 2026-12-22 · Status: **accepted** (developer, 22 Dec 2026). Plan: `docs/plans/broadcast-notifications.md`.
Amends ADR 0027 (nothing about readers on the server) and ADR 0103 decision 4 (nothing about readers in the panel).

## Context

The developer wants to send news to the app's readers and to see how many can be reached. Reminders are scheduled on the
phone and the fiqh push (ADR 0132) forgets its token, so the server knows no phone today.

## Decision

1. **Explicit consent.** A small sheet, shown once, and a Settings switch that is off by default. Permission given for
   reminders is not consent to news.
2. **Minimum storage.** `push_subscriptions` holds the Expo token, platform, language and last-seen date. No account,
   install id, IP address, activity or fiqh link. Turning it off deletes the row; 180 days unseen deletes it too.
3. **Numbers only in the panel.** Totals by platform and language, never a token or a list of phones.
4. **Sent by the API** through Expo from the existing Horizon queue. A group is never sent twice; dead tokens are removed.
5. **Spec §5 `devices` stays unbuilt.** It belongs to accounts.

## Consequences

- The privacy policy and both store forms must declare a device identifier before release.
- Readers on 1.0.5 can't be reached until they update and agree.
- The spec (§5, §9, §13) and ADR 0027 and 0103 are updated with the build.
