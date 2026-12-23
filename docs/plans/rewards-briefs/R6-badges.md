# R6 brief: badge catalog and engine (`docs/plans/rewards.md` §5.3)

Read `_common.md` and `docs/plans/rewards.md` §5.3, and `docs/plans/rewards-hadith.md` first. **Your files:** new
`apps/mobile/src/features/rewards/data/{catalog,catalog-types,snapshot,rules,evaluate,badge-text}.ts` with tests, and a new top-level `rewards` block in `src/core/i18n/locales/{ar,en}.json`
(you are the only one who edits them). Do not touch `metrics.ts`, `activity-repository.ts`, `mmkv.ts` or any feature file. Another agent writes `streak.ts`
(`computeStreak`), so your engine takes streak numbers as input.

## Types
`BadgeTier = 'bronze' | 'silver' | 'gold' | 'platinum'`; `BadgeArt` = the 20 art names in `design-assets/rewards/` (`<art>-<tier>.webp`): mushaf, khatma, misbaha, streak, fanous, hadith,
explore, surah, juz, ayahs, tower, listening, morning, evening, worship, seerah, kahf, names, duas, prayer.
`BadgeDef = { id: string; family: BadgeFamily; art; tier; hidden: boolean; rule: BadgeRule; text: BadgeText; hadith?: HadithRef }`. `BadgeRule` is data (a discriminated union), never a function.
Ids are stable, such as `pages.total.100`, `surah.18`, `streak.reading.7`: they are stored, so they never change.

## Snapshot: everything the rules need, read once
`buildSnapshot({ db, contentDb, streaks, discoverDone, prayerNotificationsOn, hijriOf, now }): RewardsSnapshot`: one `GROUP BY metric` query on `activity_days` (sum, best day, number of days), `read_pages`, existing personal
tables (bookmarks, notes, highlights, my duas, khatma plans, favourites, reminders; read `core/db/user/schema.ts`), and page ranges for surahs, juz and hizb from the content database (never hard-coded).

## Families (the developer confirmed this list; do not drop or add a family)
| Family | Badges |
|---|---|
| pages.total | 1, 2, 5, 10, 20, 50, 100, 200, 300, 400, 500, 604, 1000, 2000, 5000, 10000 |
| pages.day (best day) | 1, 2, 5, 10, 20, 40, 60 |
| ayahs.day | 10, 100, 1000 |
| surah | 114: every page of the surah was read. Hidden, except surahs 1 and 93 to 114 |
| juz, hizb | 30 and 60: every page of it was read |
| khatma | total 1, 2, 3, 5, 10, 25 = the larger of min(times_read) over all 604 pages and the completed full-Quran khatma plans; `khatma.ramadan`: all 604 `last_read_date` in one Ramadan; `khatma.30days`, `khatma.7days`: all 604 within that many days, or a completed full plan that took no longer |
| streak.reading | longest: 1, 3, 7, 10, 14, 21, 30, 40, 60, 100, 150, 200, 300, 365, 500, 1000 |
| streak.azkar | longest: 1, 7, 30, 100 |
| listening | minutes 10, 60, 300, 1000, 5000; surahs heard to the end 1, 10, 50, 114; reciters 3, 5, 10 |
| azkar | each of morning, evening, after_prayer, before_sleep, after_waking: 1, 7, 30, 100, 365 completions |
| dhikr | **built at run time** from the installed Azkar content: each session unit whose sourced count is 3 or more: totals 100, 1000, 10000. Its name is the dhikr's own text from the content, never typed in the app |
| misbaha | taps 100, 1000, 10000, 100000, 1000000; days with the target reached 7, 30, 100 |
| hadith | read 1, 10, 100, 1000; opened one per collection (the ten slugs, from the content or the API contract); 40 read in one collection |
| duas | read 1, 10, 50; first personal dua |
| names | 1, 33, 66, 99 distinct |
| seerah | first event; one per era (level) in `features/seerah/data/level-config.ts`; all places visited (the total from the content) |
| guides | one per worship guide (hajj, umrah, siyam) and per prayer-guide tab |
| occasions | al-Kahf on 4, 12 and 52 Fridays; reading on 1, 5 and all of the last ten nights of Ramadan; on the Day of Arafah; on 1 and all of the first nine days of Dhul Hijjah; on 1 Muharram; on Ashura; 10 and all days of Ramadan. A day is a `reading_day`, dated with the app's Hijri code and its adjustment |
| prayer | prayer notifications are on |
| explore | one per Discover id (`features/discover/registry.ts`) and one each for: bookmark, note, highlight, khatma, reminder, favourite reciter, qibla, zakat, moon, hijri, tajweed, download |

Tiers follow the position in a family: early targets bronze, then silver, then gold; the last or hardest are platinum. Single badges are bronze, except: all of the Seerah places, the 99 Names, khatma in 7 days and khatma in Ramadan (platinum), khatma in 30 days (gold).

## Text
Generated from templates: per family a title and a description with `{{count}}` / `{{name}}`, with **all six Arabic plural forms** (`_zero _one _two _few _many _other`), as the locales do now. Surah, collection, era and guide names come from existing data or keys.
Plain, warm, honest Arabic, addressed to everyone (follow the locale file's style). **Never promise or mention a religious reward, merit, forgiveness or rank, and never write a hadith or an ayah in the copy.** The developer reviews every string.
Hadith references by number only, exactly as `docs/plans/rewards-hadith.md` approves: streak.reading → Muslim 1830 (its number in the app), misbaha → Bukhari 6405, azkar after_prayer → Muslim 597 (use the app's own number for it, as listed in the file), khatma.30days → Bukhari 5052. No other badge has one.

## Engine
- `badgeProgress(def, snapshot): { value: number; target: number; earned: boolean }`, value capped at target.
- `evaluateBadges(snapshot, earnedIds): string[]`: newly earned ids, in catalog order. An earned badge is never taken back.
- `nearestBadges(snapshot, earnedIds, n)`: not earned, not hidden, value > 0 first, highest value/target; at most one per family (and series).
- The whole catalog is evaluated in under 20 ms on 40,000 `activity_days` rows in the test database, snapshot excluded; report the snapshot time too.

## Tests
Unique ids; every id format; the total count (report it per family); every key exists in both locales, with all plural forms; every family's rule at target − 1 and at the target; hidden rules; hadith references only from the approved list;
Ramadan and Dhul Hijjah in a 29-day and a 30-day month; backfill from a database that already has Azkar history and khatmas; evaluating twice earns nothing new.
