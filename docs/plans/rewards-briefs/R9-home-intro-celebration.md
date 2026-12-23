# R9. Home chip, entry points, intro card, celebration, evening reminder

Read `_common.md`, `docs/plans/rewards.md` §5.3 «Celebration», §5.4, «Reuse rule», the `apple-design` skill, and the frames
`screens/frames/rewards/{HomeStreakChip,RewardsIntro,BadgeEarnedSheet}.html` (render with
`python3 packages/design-tokens/scripts/frame-shot.py <FrameId> <out.png>`; Chromium is `/opt/pw-browsers/chromium`). Match them exactly.
**Data only from `features/rewards/state/{contract,rewards-store}`** (stubs for now; mock in tests). Copy only from the
existing `rewards.*` keys: **do not edit the locale files**; report a missing key.

**Your files:** `app/_layout.tsx`; `features/home/components/ContinueReadingCard.tsx` and `features/home/screens/HomeScreen.tsx` (+
tests); the menu screen and the My Quran screen (one entry each, + tests); new
`features/rewards/components/{StreakChip,BadgeCelebration,CelebrationBurst,BadgeEarnedDialog,RewardsIntroDialog,RewardsIntroGate,
CelebrationGate,EveningReminderRow}.tsx` with one test each; `features/rewards/intro.ts`, `features/rewards/celebration-routes.ts`,
`features/rewards/reminder.ts`; `features/notifications/*` only as needed to schedule and cancel the reminder.

1. `_layout.tsx`: mount `<RewardsRuntime enabled={ready} />` (R8a's component, `features/rewards/components/RewardsRuntime.tsx`; until it exists
   leave a clearly reported gap, never a stub that stays), `<RewardsIntroGate />` and `<CelebrationGate />` beside `WhatsNewGate`,
   and the routes `rewards/index`, `rewards/streak` (pushOptions), `rewards/badge/[id]` (sheetScreenOptions).
2. **StreakChip** in the card's top row as the frame. Tapping it opens `/rewards`; the rest of the card still opens the reader.
   A nested button inside a card that is one accessibility element is not reachable: make both reachable by VoiceOver.
   At 0 days show «ابدأ اليوم». At least 44 pt of touch area. Nothing while `useStreaks()` is null (no layout jump).
   `ContinueReadingCard` keeps working without the prop.
3. **Entries:** a «الأوسمة والمواظبة» row in the menu and one in My Quran, with the components those screens already use.
4. **RewardsIntroDialog**, once (`storageKeys.rewards.introSeen`), on the Home tab only, after onboarding and never together
   with `ForceUpdateGate`, `WhatsNewGate`, a tab intro or the Discover tour (`useAppPopupStore` shows how they wait).
5. **CelebrationGate**: shows `useCelebration()` only on calm routes. Write `canCelebrate(pathname)` as an allowlist (the Home, My Quran and menu
   tabs, `/rewards`, `/khatma`, `/discover`): never in the reader, the player, an Azkar session, the misbaha, a hadith, a
   dua, or while a sheet or another pop-up is open or a recitation is playing. It waits, it is never dropped.
   Order: intro, then the backfill summary, then badges.
6. **BadgeEarnedDialog** as the frame: medal, tier title, badge title, description, then **every** other badge in the
   list (scrolls when there are many; none is left out and none replaces another), «حسنًا» → `finishCelebration(shown)`,
   «مشاركة» → `shareBadge` from R8b's `features/rewards/share.ts` (`shareBadge(title: string): void`). `badge-copy.ts` (R8b): `badgeTitle(t, locale, def)`,
   `badgeDescription(t, locale, def)`. Import them; do not copy them.
   Mark as celebrated only on close, with the ids that were shown.
7. **BadgeCelebration / CelebrationBurst**: the medal pops in, a slow gold ray burst turns behind it, sparkles, one confetti fall in
   brand colours, one success haptic. Reanimated and Skia only, durations and easing from `core/theme/motion.ts`, under
   3 s, stopped on unmount. **Reduce Motion:** the glow fades in; no rays turning, no confetti; the haptic stays. Decorative parts
   are hidden from screen readers; the title is announced once.
8. **Evening reminder**, off by default (`storageKeys.rewards.eveningReminder`), `EveningReminderRow` (no props): asks permission in context through the
   existing helper, schedules at 21:00 for today only if today has no reading credit, and tomorrow otherwise; re-planned on launch, on
   foreground and when the streak changes; cancelled when off, during an active pause, and on clearing personal data. Use
   the existing channels and respect the iOS 64-notification budget as the other reminder services do. The tap opens the reader.

Tests as in `_common.md`, plus: the chip and the card open different things; canCelebrate for every route in `app/`; 12 badges at
once are all listed; closing marks only the shown ids; intro shows once; reminder planning on each side of 21:00, after
reading, in a pause, and with the permission denied.
Report every visible difference from the frames.
