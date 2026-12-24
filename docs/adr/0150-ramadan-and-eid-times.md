# 0150 — Ramadan and Eid times on the Salah tab

Date: 2026-12-24 · Status: **accepted** (developer, 24 Dec 2026: all decisions, the copy and the frames `SalahRamadan` and `SalahEid`) · Amends ADR 0043 (names, Hijri, moon; decisions 7 and 8), ADR 0057 (Salah layout) and ADR 0117 (calculation method) · Rests on ADR 0030, 0083, 0087, 0116, 0130

## Context

The developer asked for the times and events of Ramadan and Eid: Shorouk, qiyam, tahajjud, Taraweeh, Zakat al-Fitr, the Eid prayer «and everything related to that».

What the app has today:

- Shorouk is a row of the times card. It needs no work.
- The Hijri calendar marks 1 Ramadan, 1 Shawwal and 10 Dhul Hijjah.
- `hijri/reminders/occasion-schedule.ts` computes occasion reminder dates, but no app code calls it.
- ADR 0117 left out the 30 minutes that Umm al-Qura adds to Isha in Ramadan, so Isha shows early in Saudi Arabia for the whole month.

## Decision

### Chosen by the developer, 24 Dec 2026

1. **A seasonal card on الصلاة**, under today's times and above the Qibla row. The five prayers and Shorouk do not change.
2. **Eid prayer:** the start of its time, calculated as sunrise plus 15 minutes, with a note that the time announced by the user's mosque or country comes first.
3. **Taraweeh has no clock time:** «بعد العشاء حتى الفجر». **Qiyam and tahajjud** show the start of the last third of the night: Maghrib plus two thirds of the time to the next Fajr.
4. **Reminders** for Zakat al-Fitr, the Eid prayer, tahajjud and Taraweeh. All are off until the user turns them on.

### Approved with the proposal

5. **When each row shows.** Dates follow the Hijri calendar and the user's adjustment (−2 to +2 days).

   | Row | Shown |
   |---|---|
   | Last third of the night | Every day. Between midnight and Fajr it is the night in progress, not the next one |
   | Taraweeh | From 30 (or 29) Shaʿban until the day before the last day of Ramadan, because the night comes before its day: the first Taraweeh is on the evening before 1 Ramadan, and the evening before Eid has none |
   | Zakat al-Fitr | The last two days of Ramadan, and Eid day until the Eid prayer time begins |
   | Eid prayer | The day before each Eid, and Eid day until Dhuhr |

   The card title is «قيام الليل» on ordinary days, «رمضان» in Ramadan, and the Eid's name while the Eid row shows.
6. **Reminder times and slots.** iOS keeps 64 pending notifications. A reminder takes slots only while it is on, from the Azkar share, as khatma reminders do (ADR 0130).

   | Reminder | Fires | Slots |
   |---|---|---|
   | Tahajjud | At the start of the last third | 3 nights, rolling (14 on Android, which has no limit of 64) |
   | Taraweeh | 15 minutes after Isha | 3 nights, rolling, in Ramadan; 1 outside it (the first night), so the reminder arrives even when the app is not opened just before Ramadan |
   | Zakat al-Fitr | 09:00 on the last day of Ramadan | 1 |
   | Eid prayer | 30 minutes before its time begins | 1, the next Eid |

   They are scheduled by the prayer notification sync (ADR 0030), with the system sound and never the adhan. The existing renew reminder (ADR 0083) covers the rolling windows. With all four on and every khatma slot used, Azkar keeps 3 of its 19 slots. The yearly zakat reminder already schedules 2 notifications that `budget.ts` does not count; this work counts them, which leaves 1.
7. **Isha in Ramadan, Saudi Arabia only:** 120 minutes after Maghrib instead of 90, the Umm al-Qura rule. It applies in `timesFor`, so the screens, adhan, widgets and reminders agree. The user's Hijri adjustment does not change it (ADR 0043 B2). **Open before release:** confirm it against an official Umm al-Qura timetable. On 24 Dec 2026 only an unofficial site (saudiprayertimes.pages.dev) was found stating it.
8. **No rulings of our own.** Rows hold names, times and the short copy below. There is no text about virtue, no Zakat al-Fitr amount and no fixed Laylat al-Qadr.

### Copy

| Arabic | English |
|---|---|
| الثلث الأخير من الليل · قيام الليل والتهجد | Last third of the night · Qiyam and tahajjud |
| صلاة التراويح · بعد العشاء حتى الفجر | Taraweeh · After Isha, until Fajr |
| زكاة الفطر · تُخرج قبل صلاة العيد | Zakat al-Fitr · Given before the Eid prayer |
| صلاة عيد الفطر · يبدأ وقتها | Eid al-Fitr prayer · Its time begins |
| وقت العيد محسوب: بعد الشروق بربع ساعة. وما يعلنه مسجدك أو بلدك هو المقدَّم. | Calculated as 15 minutes after sunrise. The time your mosque or country announces comes first. |

## Consequences

- No new package, API call or database change. Settings live in MMKV. It can ship as an EAS Update, once `fingerprint:compare` confirms it.
- The calendar is calculated, so a sighting can move Ramadan or Eid by a day. The user corrects it with the existing adjustment, and a change re-plans the reminders.
- 1 Ramadan 1448 is 8 February 2027 and Eid al-Fitr is 9 March 2027 in the calculated calendar, so the update should ship before 7 February, the first Taraweeh night.
- Not included: a Shorouk reminder, imsak and iftar countdowns, widgets and the watch, and reminders for the other Hijri occasions.

## Steps

1. Times and visibility as pure functions with tests: both month lengths, the first and last Taraweeh night, after midnight, adjustment, and both Eids. Isha in Ramadan.
2. The seasonal card in Arabic and English, checked against the frames.
3. The four reminders, the shared budget, and their rows in the reminders hub.
4. Spec §12 and §13, then the mobile checks and a look on a device.
