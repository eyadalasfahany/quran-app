# R7 brief: badge images and the medal

Read `_common.md` first. **Your files only:** new `apps/mobile/src/features/rewards/art/{badge-images,tier-colors}.ts`, `features/rewards/hooks/useBadgeImage.ts`,
`features/rewards/components/{BadgeMedal,BadgeTierLabel}.tsx`, each with a colocated test. **No locale edits** (R6 owns them): list the keys you need in your report, and use props for text.

- `badge-images.ts`: the same behaviour as `features/prayer-guide/data/images.ts` (cache once, `.part` file, shared in-flight downloads). Base URL
  `https://audio.taybah-app.com/rewards/v1`, override `EXPO_PUBLIC_REWARDS_IMAGES_URL`; file `<art>-<tier>.webp`, 512 × 512, transparent. First look at whether the
  generic part can be one shared helper in `core/` without editing the prayer guide; if not, keep the copy small and say so. No prefetch of all 80: only what is shown,
  at most 4 downloads at once. The directory is a cache (`Paths.cache`). A failure is retried on the next mount, not in a loop.
- `art` is one of: mushaf, khatma, misbaha, streak, fanous, hadith, explore, surah, juz, ayahs, tower, listening, morning, evening, worship, seerah, kahf, names, duas, prayer. `tier`: bronze, silver, gold, platinum. Declare both as `as const` arrays here
  (`BADGE_ARTS`, `BADGE_TIERS`).
- `tier-colors.ts`: the `--tier-*` tokens of `screens/screens.css` (face, rim, ink; light and dark). Colours belong in `packages/design-tokens`: read how that package is built and tested. If adding them there is a small change to its source, do it there (you may
  edit that package and its test) and expose them through the theme; otherwise keep them in this one file with the reason in a comment. No raw hex in a component.
- `BadgeMedal({ art, tier, state, size, accessibilityLabel? })`, `state`: 'earned' | 'locked' | 'hidden'.
  - earned: the image (`expo-image`, already installed; check how the app shows local images), `contentFit="contain"`, no background or circle behind it: **the sculpture is transparent and stands directly on the card.** Until it is there, or when it cannot be loaded, a flat ۞ `Rosette` (`shared/ui/Rosette.tsx`) in the tier's colours, the same size, so nothing jumps. The image fades in over it (`timing('fast')`; no fade under Reduce Motion or from the cache).
  - locked: the flat dashed ۞ outline with a lock icon. hidden: the same with «؟» (a text prop, not a hard-coded string). Match `screens/frames/rewards/Rewards.html` and `BadgeDetailSheet.html`.
  - With a label it is one accessible image; without a label it is hidden from accessibility (its row speaks for it).
- `BadgeTierLabel({ tier, label })`: the small tier pill of the frames, in the tier's ink, contrast at least 4.5:1 in light and dark (put the computed ratios in the test).
- Tests: every art × tier URL; cache hit, download, an empty file, a failure then success on remount, at most 4 at once, unmount during a download; each state in light, dark, RTL; the accessibility rules.
