# Rewards: badges and streaks («الأوسمة والمواظبة»)

Date: 2026-12-22 · Status: **accepted (developer, 22 Dec 2026)** · ADR: `docs/adr/0135-rewards-badges-streaks.md` (accepted)

The developer asked (22 Dec 2026) for a reward system that makes people want to come back and use all of Taybah:
hundreds of badges, each with its own description, for Quran reading, Azkar and the other features, and a daily
reading streak that can be shared. It must add **no new native library** and must not make the app noticeably bigger.

**Image sharing is out of scope here** (developer, 22 Dec 2026): it ships on the 1.0.8 branch. The streak and the
badges are shared as **text** in this plan (`Share.share({ message })`, as every share in the app already is). A
follow-up step adds the image card once the 1.0.8 image share is on `main`.

---

## 1. What exists today (measured from the code, 22 Dec 2026)

| Area | What is stored | Enough for rewards? |
|---|---|---|
| Reader | `reader.lastPage` / `reader.lastVerseKey` in MMKV: the last place only | **No.** No record of which pages were read or when. |
| Khatma | `khatma_logs(plan_id, date, pages_read, last_verse_id)`: moves of the manual marker only | Partly. It shows khatma progress, not reading in general. |
| Azkar | `azkar_progress(scope_key, period_key, item_key, current_count, completed_at)`: one row per item per period, kept until the user resets | **Yes**, for sourced dhikr counts and finished sessions, including the past (backfill). |
| Misbaha | `sibha.state` (count, target, label) and `sibha.today` (today's taps) in MMKV | **No** history beyond today. |
| Hadith | `hadith_reading_position`, `hadith_bookmarks` | Last position only. |
| Daily goals | `dailyGoals` in MMKV (ADR 0034 §5) | It is a daily checklist, with no history. |
| Sharing | `Share.share({ message })` everywhere | Text only. |
| Already installed | Skia, react-native-svg, Reanimated, expo-haptics, expo-notifications, MMKV, expo-sqlite | Enough for badge art, the celebration, haptics and reminders, all without a new library. |

So the core new piece is a small **local activity log**. Everything else (badges, streaks, the screen) is computed
from it.

## 2. What I found that needs your decision first

These clash with earlier decisions. Per CLAUDE.md I'm not picking a side on my own.

1. **Khatma says «لا عدّاد انقطاع».** Phase 4 step 3 (30 Oct 2026) deliberately left the streak counter out of the
   Khatma: missed days redistribute and nothing is counted. **Proposal:** leave the Khatma exactly as it is, and make
   the reading streak a separate feature that counts *any* page read (in a khatma or not). The Khatma frame keeps its
   footnote. **Decided (developer, 22 Dec 2026): a reading streak outside the Khatma is OK; the Khatma and its
   «لا عدّاد انقطاع» footnote stay unchanged.**
2. **Non-negotiable #6 and ADR 0031 (no generated or unsourced religious content).** Badge titles and descriptions
   are **UI copy** that states what the user did («قرأت ١٠٠ صفحة من المصحف»). They never claim a reward from Allah in
   our own words. Where a badge shows a virtue (for example, "the most beloved deeds are the most regular"), it shows
   **a hadith quoted verbatim from the app's own hadith collections**, with its book and number, and a tap opens it in
   the hadith reader. The list of hadith used is approved by you, one by one (§6).
3. **ADR 0034 §4: the misbaha has no preset dhikr phrases.** Misbaha badges count taps only («١٠٬٠٠٠ تسبيحة على
   المسبحة»). They never name a phrase. Badges for named adhkar come only from the sourced Azkar content, counting
   only its sourced repetitions (ADR 0031 §6 still holds: no open-ended tally of sourced dhikr).
4. **ADR 0027: v1 is local only, with no accounts.** So there are no friends, no leaderboards and no comparisons
   with others. "Sharing with friends" means sending your streak or a badge through the system share sheet. I also
   recommend against leaderboards on religious grounds (§3).

## 3. What the Sunnah says that shapes the design

I'm listing these as **design inspiration**, not as rulings. The app must not present them as fatwas. The hadith
references are the standard numbering; each must be checked against the app's own hadith data before it is shown
(step R1), and any text shown comes from that data byte for byte.
**Only hadith from Sahih al-Bukhari and Sahih Muslim are shown in the app** (developer, 22 Dec 2026). The others in
this table explain a design choice and are never shown. The list for approval is `docs/plans/rewards-hadith.md`.

| Sunnah | Reference | What it means for the design |
|---|---|---|
| «أحبُّ الأعمال إلى الله أدومها وإن قلّ» | al-Bukhari 6464, Muslim 783 | **Regularity over quantity.** The streak needs only **one page a day**. Small daily badges are worth as much as big totals. |
| «إنما الأعمال بالنيات» | al-Bukhari 1 | The reward is from Allah, not from the app. The rewards screen opens with a short reminder of intention. There are **no points, XP or levels** for worship. |
| «من نام عن حزبه أو عن شيء منه فقرأه فيما بين صلاة الفجر وصلاة الظهر كُتب له كأنما قرأه من الليل» | Muslim 747 | **A Sunnah-shaped grace period.** If yesterday was missed, reading before **Dhuhr** today (from the app's own prayer times) still keeps the streak. This is the streak-freeze idea that other apps sell, done our way and for free. |
| «إذا مرض العبد أو سافر كُتب له مثل ما كان يعمل مقيمًا صحيحًا» | al-Bukhari 2996 | **An «عذر» (excuse) pause** for illness, travel, or a woman's period: the streak is kept, not reset. It's private, with no reason asked. |
| «من سمّع سمّع الله به، ومن يرائي يرائي الله به» | al-Bukhari 6499, Muslim 2987 | **Showing off is a real risk.** Everything is private by default. Sharing is always the user's own choice, worded as an invitation and not a boast. There's no public profile and no ranking. |
| «من دلّ على خير فله مثل أجر فاعله» | Muslim 1893 | The reason to share: inviting a friend to read. The share text invites («انضم إليّ في قراءة صفحة كل يوم»). |
| Counting dhikr on the fingers: «واعقدن بالأنامل فإنهن مسؤولات مستنطقات» | Abu Dawud 1501, al-Tirmidhi 3583 | Counting dhikr has a basis, so dhikr-count badges are fine. Ibn Mas'ud's rebuke of people counting tasbih with pebbles in a new group form (al-Darimi 210) is why we keep counting **personal**, never competitive. |
| Fixed-count adhkar: 100× «سبحان الله وبحمده» (al-Bukhari 6405), 33/33/33 + 1 after prayer (Muslim 597), 100× «لا إله إلا الله وحده لا شريك له…» (al-Bukhari 3293), istighfar 100 times a day (Muslim 2702) | as listed | These are the **natural tiers** for Azkar badges. Badges are tied to the counts that already exist in the sourced Azkar content, not to numbers we invent. |
| Khatm of the Quran in a month (the hadith of Abdullah ibn Amr) | al-Bukhari 5052, Muslim 1159 | Khatma badges: the first khatma, khatma in Ramadan, khatma in 30 days. |
| «من قام بعشر آيات لم يُكتب من الغافلين، ومن قام بمائة آية كُتب من القانتين، ومن قام بألف آية كُتب من المقنطرين» | Abu Dawud 1398 | Natural ayah tiers: **10 / 100 / 1,000** ayahs in a day. |
| Surat al-Kahf on Friday; al-Mulk at night | al-Hakim / al-Bayhaqi (Kahf); al-Tirmidhi 2891 (al-Mulk) | Occasion badges: «الكهف يوم الجمعة» (4, 12, 52 Fridays), «الملك قبل النوم». |

What I recommend **against** for religious reasons: leaderboards; points or levels for worship; "lose your streak"
guilt notifications; paid or bought streak savers; badges for amounts no one can reach (they push people to
rush through the Quran).

## 4. What other apps do (research notes)

- **Duolingo-style streaks** raise daily return a lot, but they also cause anxiety and "streak-only" behaviour
  (opening the app just to tick the box). The usual fixes are a streak freeze, repairing a lost streak, and a very
  small daily minimum. We cover these with the Dhuhr grace period, the excuse pause and the one-page minimum.
- **Quran.com** has reading goals and streaks; **Tarteel** has streaks and goals. Neither has hundreds of badges.
  That variety is where Taybah can stand out, especially badges that lead people to features they haven't found
  (Hadith, Seerah, the Names, worship guides).
- Good badge-system practice: **tiers** (a family of badges with rising targets), **progress toward the next badge
  shown**, a **celebration once** (and never again for the same
  badge), and **no badge for doing nothing** (opening the app).

## 5. The design

### 5.1 The activity log (the new data)

Three new `user.db` tables (spec §6). Local only, with no sync columns (ADR 0027), like `azkar_progress`.

```
activity_days(date TEXT, metric TEXT, value INTEGER, updated_at INTEGER, PRIMARY KEY(date, metric))
  -- one row per local day per metric: quran_pages, quran_ayahs, quran_listen_seconds, sibha_taps,
  --   azkar_items, azkar_sessions, hadith_read, dua_read, seerah_events, names_read, ...
read_pages(page INTEGER PRIMARY KEY, first_read_at INTEGER, times_read INTEGER, last_read_date TEXT)
  -- 604 rows at most: which mushaf pages were ever read (for surah, juz and khatma coverage badges)
badges_earned(badge_id TEXT PRIMARY KEY, earned_at INTEGER, celebrated INTEGER)
streak_state  -- MMKV JSON: excuse-pause ranges and the grace day used; streaks are computed, never stored
```

- **When a page counts as read** (developer, 22 Dec 2026, refined the same day: "they do not have to be sequential"):
  a page is counted **when the reader moves on from it to any other page**, next, previous or a jump (5 → 200 → 17
  counts 5 and 200), in every way of reading: scrolling the Mushaf, swiping its pages, Reading, and Focus (developer,
  22 Dec 2026). The page the reader opened on counts too, once the reader moves on. Page 604 is also counted when the reader is closed on it. **A page needs at
  least 10 seconds on screen** in one stay (developer, 23 Dec 2026, was 5: scrolling from the first page to the last must count
  nothing); the time stops under a sheet, with the phone locked, or in another app. **One count
  per page per day**; the same page on another day counts again. Pages scrolled past, and pages
  the recitation turns by itself, don't count. Listening has its own badges.
- **Everything else counts the same way:** each hadith and each dua once per day (stored, so an app restart never
  counts it twice), each misbaha tap once, each Azkar session once per period, and listening by the seconds really
  played. A failed write is retried and never written twice.
- **The same dhikr in two sessions is one dhikr** (its counts add up, one set of badges): compared by its words without
  marks, so the live Azkar pack's 24 counted items are 18 dhikr. **Every badge can be earned:** the Seerah badges use
  the eras (before and after the Hijra) and only the places that have an event. With the live content the catalog has
  **431 badges**.
- **Badges never overwrite each other** (developer, 22 Dec 2026): every badge has its own permanent id, an earned
  badge keeps its first date and is never removed, and a higher level never replaces a lower one.
- **Writes are offline-first and off the tap path** (non-negotiable #4): the reader batches page events and writes
  them after a short delay, never on a tap.
- **The day** is the device's local date. The Dhuhr grace period extends "yesterday" until today's Dhuhr.
- **Backfill on first launch:** Azkar history (`azkar_progress`) and Khatma logs already exist, so badges the user
  has already earned are granted silently (with no flood of celebrations, just one summary: «حصلت على ١٢ وسامًا
  سابقًا»). Reading has no history, so reading badges start from day one.
- **Size:** about 10 rows a day, so ten years is under 40k rows. That's nothing.

### 5.2 Streaks («المواظبة»)

- **Main streak: Quran reading.** One page a day keeps it alive.
- **Azkar streak** (developer, 22 Dec 2026), shown on the same screen: a day counts when **both** the morning and
  the evening sessions are finished that day. Computed the same way from `activity_days` (and backfilled from
  `azkar_progress`). It uses the excuse pause but **not** the Dhuhr grace period, because each session has its own
  time. No daily-goals streak in v1.
- **Rules:** the Dhuhr grace period (Muslim 747) and the excuse pause (al-Bukhari 2996), up to 14 days at a time,
  as above. **Longest streak** is kept and shown, so a broken streak is never "everything lost".
- **Streak milestones** are badges: 1, 3, 7, 10, 14, 21, 30, 40, 60, 100, 150, 200, 300, 365, 500 and 1,000 days.
- **Reminder:** one optional local notification in the evening, «لم تقرأ اليوم بعد — صفحة واحدة تكفي», only if
  the streak is on and nothing was read today. It's off by default. It goes into the existing notification layer and
  the iOS budget (spec §13: 1 slot, taken from the Azkar allowance or a new line).
- **Home:** a small streak chip on the «تابع القراءة» card (🔥 is not our style: a crescent or a rosette glyph with
  the number). Tapping it opens the rewards screen.

### 5.3 Badges («الأوسمة»)

**Defined as data, not as images.** A badge catalog in TypeScript (`features/rewards/data/catalog.ts`): an id, a
family, a tier, a rule (metric + target or condition), the i18n keys for the title and description, an optional
hadith reference, and its sculpture. **No badge is hidden** (developer, 22 Dec 2026): each shows how to earn it.

**Badge art: realistic sculptures (developer, 22 Dec 2026; replaces "drawn in code").** The developer asked for
realistic 3D badges in the spirit of a carved marble sculpture, **with no faces, people, animals or any living
being** (Shari'ah), and **a different shape for each kind of achievement**, relatable to what was done. Each family
has its own sculpture in white marble and polished metal, in Taybah's green and gold, for example: the mushaf on a
rehal (pages read), a mosque in a broken ۞ star (khatma), misbaha beads (dhikr), a crescent and lantern (reading
streak), a fanous (occasions), bound books (hadith), an astrolabe (exploring), a mihrab (a surah), a ۞ rosette
medallion (a juz), a minaret (listening), a rising sun and a crescent over a pavilion (morning and evening azkar), a
prayer rug (worship guides), a palm oasis (Seerah), a cave (al-Kahf on Friday), a girih sphere (the Names), a lattice
window (duas), and a table clock with five stars (prayer notifications; never a bell, Muslim 2114).
- **Made with AI image generation** (Figma's image tool), each on flat black, then cut out by code into a
  **transparent** image: the background and large enclosed holes go, glows and edges get soft alpha. No sculpture
  contains script or writing: generated Arabic would be fake text. The developer approves every image.
- **Tiers:** bronze, silver, gold, platinum come from one sculpture by recolouring only its metal; the marble and the
  leather never change, so the four tiers of a badge are the same object.
- **Files:** WebP with alpha, 512 px, about 40 KB each (`design-assets/rewards/<art>-<metal>.webp`, 20 sculptures ×
  4 metals = 3.2 MB). **In the app they're served from R2**, uploaded 22 Dec 2026:
  `https://audio.taybah-app.com/rewards/v1/<art>-<metal>.webp`, cached for a year, so a changed image needs a new
  folder (`v2`). The app keeps each one on the device after its first view, so the app binary does not grow; a badge
  whose image isn't cached yet shows the tier-coloured placeholder.
- Locked badges stay flat (dashed ۞ with a lock), so earned and not-earned never look alike.

**Families and an estimate of the count (about 400):**

| Family | Badges | Count |
|---|---|---|
| Quran pages, lifetime | 1, 2, 5, 10, 20, 50, 100, 200, 300, 400, 500, 604, 1,000, 2,000, 5,000, 10,000 | 16 |
| Pages in one day | 1, 2, 5, 10, 20 (one juz), 40, 60 | 7 |
| Ayahs in one day (Abu Dawud 1398 tiers) | 10, 100, 1,000 | 3 |
| Every surah finished | one badge per surah (114) | 114 |
| Every juz finished | 30 + every hizb 60 | 90 |
| Khatmas | first, 2, 3, 5, 10, 25; khatma in Ramadan; khatma in 30 days; khatma in 7 days | 9 |
| Reading streak | 1, 3 … 1,000 days (§5.2) | 16 |
| Listening | minutes listened: 10, 60, 300, 1,000, 5,000; a full surah listened to; 10 reciters tried | 12 |
| Azkar sessions | morning, evening, after prayer, sleep, waking: 1, 7, 30, 100, 365 completions each | 25 |
| Azkar streaks | morning + evening both done: 1, 7, 30, 100 days | 4 |
| Named adhkar (sourced only) | for each sourced dhikr that has a fixed count: totals of 100, 1,000, 10,000 | ~60 (depends on the content) |
| Misbaha | 100, 1,000, 10,000, 100,000, 1,000,000 taps; daily target met 7, 30, 100 days | 8 |
| Hadith | first hadith; 10, 100, 1,000 read; 10 hadith read from each collection (10 badges); 40 hadith read in one book | ~17 |
| Duas | first dua; 10, 50 read; first personal dua written | 4 |
| Names of Allah | 33, 66, all 99 read | 3 |
| Seerah | every place on the map visited | 1 |
| Worship guides, prayer guide | each guide read once | ~8 |
| Occasions (Hijri calendar, from the existing Hijri code) | al-Kahf on Friday (4, 12, 52 Fridays); reading in each of the last ten nights of Ramadan; reading on the Day of Arafah; the ten days of Dhul Hijjah; the first day of Muharram | ~12 |
| Prayer notifications (developer, 22 Dec 2026) | one badge for turning on prayer notifications. **Backfilled:** on first launch of the update, a device that already has them on gets it at once, silently grouped with the other backfilled badges | 1 |
| **Total** | | **401** |

**No badge for opening a screen or using a basic tool once** (developer, 22 Dec 2026): the «اكتشف» family (26), the
first Seerah event and eras, and the first Name were removed.

**Badge list confirmed** (developer, 22 Dec 2026), with a 1-day badge added to the reading streak and the Azkar
streak so the first day already earns one.

**Badge description:** each badge has 1) a title, 2) one line on what you did or have to do («اقرأ سورة الكهف يوم
الجمعة أربع جمعات»), 3) progress toward it («٢ من ٤»), 4) the date earned, 5) where relevant, one approved hadith
quoted from the app's own collection with a link to it.

**Celebration (developer, 22 Dec 2026):** when a badge is earned, the earned sheet opens with a celebration: the
sculpture pops in, a slow gold ray burst turns behind it, gold sparkles twinkle, and one burst of confetti in the
brand colours falls once, with a light success haptic (`expo-haptics`). Built with Reanimated and Skia, which the app
already has: no new library. **Reduce Motion:** only the glow fades in, with no rays turning and no confetti; the
haptic stays.
**Never** during recitation or while reading: it waits until the user leaves the reader. It opens
on the first list they come back to (Home, the Mushaf tab, My Quran, the menu, or the Azkar, Hadith and Dua lists).
The one-time intro goes first on Home only. Several at once show as one
grouped sheet.

### 5.4 The rewards screen

`/rewards`, reached from the Home streak chip, My Quran, and the menu.
- Top: the reading streak (current, longest), a month calendar of days read, and the grace and excuse controls.
- Then: **«أقرب الأوسمة»**, the 3 badges you're closest to (this is what keeps people using the features).
- Then: all badges by family, earned ones in colour, the rest dimmed with progress.
- A badge opens its detail sheet with **«مشاركة»** (text share, for now).
- **Always on** (developer, 22 Dec 2026): badges and streaks are on for every user from the start, with **no off
  switch** in Settings. A one-time intro card explains them. Clearing personal data clears the log too.

### 5.5 Text share (until 1.0.8's image share lands)

`Share.share({ message })` with a short invitation: «أواظب على قراءة القرآن منذ ٣٠ يومًا في تطبيق طيبة. انضم
إليّ: صفحة واحدة كل يوم.» plus the website link. For a badge: its title and the same invitation. The wording is set
in i18n and approved by you.

## 6. Steps

Each step is small, has its own brief, and runs the mobile gates (`npm run lint && npx tsc --noEmit && npm test &&
npx expo-doctor`). No native change in any step, so everything ships as an **EAS Update** (check with
`npx eas-cli fingerprint:compare` before publishing).

- [x] **R0. Decisions** (22 Dec 2026). §2 and all of §7 answered by the developer; ADR 0135 accepted.
- [x] **R1. Hadith list.** I list each hadith in §3 with its exact text and number from the app's own hadith data;
  you approve which ones appear in the app. Only al-Bukhari and Muslim (developer, 22 Dec 2026). List written
  22 Dec 2026: `docs/plans/rewards-hadith.md`; approved as suggested (22 Dec 2026): 8 shown, 1 reference only, 3 not shown.
- [x] **R2. Frames (ADR 0087)** (approved by the developer, 22 Dec 2026): `Rewards`, `RewardsDark`, `RewardsEnglish`,
  `BadgeDetailSheet`, `BadgeEarnedSheet`, `HomeStreakChip`, `StreakCalendar`, `RewardsEmpty`, and `RewardsIntro`.
  Rebuild and hand over the review links.
- [x] (22 Dec 2026) **R3. Activity log.** The `activity_days`, `read_pages` and `badges_earned` tables, the migration, the
  repository, the spec §6 update, and tests (one count per page per day, the day boundary, time zone change,
  clearing data).
- [x] **R4. Recording (22 Dec 2026).** Reader page-dwell tracking (batched, off the tap path), audio listening, misbaha taps, Azkar,
  Hadith, Duas, Names, Seerah. Tests for each source.
- [x] (22 Dec 2026) **R5. Streak engine.** Pure functions: current streak, longest streak, the Dhuhr grace period, the excuse pause,
  and the calendar. Tests: midnight, DST, time zone travel, a missing location (grace falls back to 12:00), an
  excuse across a month boundary.
- [x] (22 Dec 2026) **R6. Badge engine and catalog.** The catalog as data, rule evaluation, progress, backfill and the "earned
  once" guarantee. Tests: every rule family, backfill without a flood, idempotence. A test checks the catalog
  (unique ids, i18n keys present in Arabic and English, hadith references valid).
- **Reuse rule for R7–R10 (developer, 22 Dec 2026).** The frames are built from the redesign v2 frames, and the app
  is built from the components it already has. A new component is made only where nothing fits, and the brief names
  why. Reuse:
  - **Sheets:** `features/reader/components/SheetHost.tsx` with `shared/ui/SheetHeader.tsx` (ADR 0020 detents).
  - **Dialog cards** (badge earned, intro): built like `shared/ui/ConfirmDialog.tsx` and
    `features/whats-new/components/WhatsNewDialog.tsx`, using their parts (`ConfirmDialogActions`, `ConfirmDialogButton`).
  - **Screen:** `ScreenHeader` / `BackButton`, `V2Card`, `V2SectionHeader`, `V2ListGroup`, `V2ListRow`, `V2IconTile`,
    `V2Tile`, `V2Ring` / `NumberRing`, `V2ProgressBar`, `V2PillButton`, `Chip`, `SegmentedControl`, `EmptyState`,
    `Icon`. The layout follows `DiscoverV2` (the summary card and the grouped list).
  - **Medal:** `BadgeMedal` shows the sculpture image; only its locked state is drawn, on
    `shared/ui/Rosette.tsx`'s outline, not a second star.
- [x] (22 Dec 2026) **R7. Badge art.** The sculptures (approved by the developer) uploaded to R2, and one `BadgeMedal` component
  that shows a badge's sculpture and tier from the cache, with the flat locked state and a placeholder
  while loading, with its test file.
- [x] (22 Dec 2026) **R8. Rewards screen and sheets**, composed only of components (frontend rule), checked against the frames on *(Done 22 Dec 2026.)*
  the iPhone 17 simulator.
- [x] (22 Dec 2026) **R9. Home chip, intro card, celebration, evening reminder.** *(Done 22 Dec 2026.)*
- [x] (22 Dec 2026) **R10. Text share.** *(Done 22 Dec 2026.)*
- [ ] **R12. Names and hadith (developer, 22 Dec 2026).** Each counted badge has a name of its own in Arabic and English, and
  its description states the exact number first. A name may draw on anything; a quote is always letter for letter
  from al-Bukhari or Muslim. 27 more hadith candidates await approval in `docs/plans/rewards-hadith.md`.
- [ ] **R13. «مصحفي» redesigned with the dashboard, and several bookmarks**: `docs/plans/progress-dashboard.md`.
- [ ] **R11. Review and release.** A code review and a feature review against the frames; an EAS Update.
- [ ] **Later (after 1.0.8):** the streak and badge image cards using the 1.0.8 image share. **Later (needs a store
  build):** the streak on the Home Screen widget and the watch.

## 7. Open questions

1. ~~**Q1.** Is a reading streak outside the Khatma OK, with the Khatma's «لا عدّاد انقطاع» unchanged? (§2.1)~~
   **Yes** (developer, 22 Dec 2026).
2. ~~**Q2.** Are the Dhuhr grace period and the private excuse pause what you want, instead of streak freezes?~~
   **Yes** (developer, 22 Dec 2026): reading before Dhuhr keeps yesterday; a private «عذر» pause of up to 14 days.
3. ~~**Q3.** When does a page count as read?~~ **When you move to the next page, the previous one is added**
   (developer, 22 Dec 2026). Listening doesn't count for the streak.
4. ~~**Q4.** On by default or opt-in?~~ **On by default and always on, with no off switch** (developer,
   22 Dec 2026).
5. ~~**Q5.** Extra streaks in v1?~~ **Add the Azkar streak** (morning and evening both finished) (developer,
   22 Dec 2026). No daily-goals streak in v1.
6. ~~**Q6.** Who checks the hadith and badge wording?~~ **The developer checks it** (22 Dec 2026), in
   step R1 (the hadith list) and in step R11 (all badge copy, Arabic and English) before release.
7. ~~**Q7.** Branch?~~ **`feature/rewards` from `main`** (developer, 22 Dec 2026), merged to `main` when R11 is done.
