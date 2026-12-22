# R8b + R10. Rewards screen, streak calendar, badge detail, text share

Read `_common.md`, `docs/plans/rewards.md` §5.2–5.5 and «Reuse rule», the `apple-design` skill, and the frames
`screens/frames/rewards/{Rewards,RewardsDark,RewardsEnglish,RewardsEmpty,StreakCalendar,BadgeDetailSheet}.html` (render them
with `python3 packages/design-tokens/scripts/frame-shot.py <FrameId> <out.png>`; Chromium is `/opt/pw-browsers/chromium`).
Match them exactly: spacing, sizes, tokens. **Data only from `features/rewards/state/{contract,rewards-store}`** (stubs
for now; mock the store in tests). Copy only from the existing `rewards.*` keys: **do not edit the locale files**; report
a missing key.

**Your files:** `src/features/rewards/screens/{RewardsScreen,StreakScreen,BadgeDetailSheet}.tsx`, new components in
`src/features/rewards/components/` (one file and one test each), `src/features/rewards/badge-copy.ts`,
`src/features/rewards/share.ts`, and routes `app/rewards/{index,streak,badge/[id]}.tsx`. The R9 agent owns `app/_layout.tsx`
and registers `rewards/index`, `rewards/streak` (push options) and `rewards/badge/[id]` (sheet options).

1. `badge-copy.ts`: `badgeTitle(t, locale, def)`, `badgeDescription(...)`, `badgeStatusLabel(...)`. `count` → plural with
   `{ count, formatted: formatNumber(count, locale) }`; `number` → formatted; `nameKey` → translated name; `name` as stored.
   Durations: `t('rewards.streak.days', { count, formatted })`.
2. **RewardsScreen**: `ScreenHeader`, the intention line, two streak cards (tap → `/rewards/streak?streak=reading|azkar`),
   «أقرب الأوسمة» (3 rows with `V2ProgressBar`), «كل الأوسمة» with the total, the chips, then the grid by family group.
   About 430 badges: use a virtualised list (the list component the app already uses for long lists), 3 columns on compact and more by
   available width (`useWindowClass`), only visible medals mount. Within a family show earned first in catalog order.
   A badge title takes at most 2 lines in the grid (a dhikr can be long); the detail sheet shows all of it.
   Every badge is its own cell with its own key: a higher level never replaces a lower one.
   Secret badges: «؟», label `rewards.screen.secret`, never the title, for screen readers too.
   Empty state as `RewardsEmpty` when nothing is earned.
3. **StreakScreen** as `StreakCalendar`: `SegmentedControl` reading/Azkar, the count, the three numbers, the month grid from
   `useStreakMonth` with previous/next month (none after this month), the week starting as `features/hijri/data/grid.ts`
   does, the legend, the «عذر» card (choose 1–14 days → `startPause`, `endPause`; `needs_reading` → its line), the reminder
   toggle row (`EveningReminderRow`, from the R9 agent: `features/rewards/components/EveningReminderRow.tsx`, no props), share.
   State is never colour alone (each day has an accessibility label and a distinct mark).
4. **BadgeDetailSheet** in `SheetHost` + `SheetHeader`: medal 168, tier line, title, description, date earned or
   progress, the next level of the same series with its progress, the hadith, share (earned only), close.
   The hadith text comes only from the app's own collection in the content database (the hadith feature's repository),
   byte for byte, with its book and number and a link to it. When the collection is not installed show only the book and
   number. Never type hadith text in code or copy.
5. **Share** (`share.ts`): `Share.share({ message })` with `rewards.share.*` and the website link on its own line (reuse the
   app's existing website URL constant if there is one, else `https://taybah-app.com`).
6. Tests per component: render, props, interaction, RTL and LTR, accessibility role and label, Reduce Motion where it moves;
   the screens with the store mocked: normal, empty, 431 badges, secret badge, many earned in one family.

Report a list of every visible difference from the frames.
