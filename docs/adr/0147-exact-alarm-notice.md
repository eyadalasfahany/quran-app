# 0147 — A notice while Android's exact-alarm access is missing

Date: 2026-12-24 · Status: accepted (developer, 24 Dec 2026) · Amends ADR 0064 item 6 and ADR 0082 item 2

## Context

A user on Android 17 reported prayer notifications arriving late while the times in the app were right. Without exact-alarm access (`SCHEDULE_EXACT_ALARM`, denied by default for new installs on Android 14+) the alarm-clock delivery of ADR 0082 falls back to inexact alarms. That user's access has not been confirmed; it is the likely cause. The app asked once, after the bells turned on by default, and again only when a bell was turned on. Nothing showed that notifications could be late, and access granted straight from the system settings re-planned nothing until the next launch, day or settings change.

## Decision

1. **A notice on الصلاة**, above the times card, while at least one bell is on and exact-alarm access is denied. Android only. It can't be dismissed; it goes away when access is granted or every bell is off.
2. **Tapping it opens the exact-alarm dialog**, which now lists three steps before it opens the system screen. Every caller of the dialog shows the steps.
3. **A change of access re-plans** the prayer notifications on the next return to the app, from the last known place.

## Consequences

- JavaScript only, so it ships as an EAS Update.
- The steps describe the system switch instead of quoting it, because its name differs by phone and language.
- Other reminders (azkar, goals, daily) are not re-planned by the access change; they follow at their next re-plan.
