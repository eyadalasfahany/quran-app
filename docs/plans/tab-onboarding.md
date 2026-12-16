# Onboarding by tab (ADR 0119)

Branch `feat/tab-onboarding`. Status: **frames approved 15 Dec 2026; building.**

## What changes

- **First launch:** Language → Script → Reciter (3 screens). The «ما في طيبة» tour screen is removed.
- **Each tab:** the first time its root opens, a `TabIntroSheet` explains that tab only, then never again on this device.

| Today's first launch | After |
|---|---|
| 1 Language | stays (1 of 3) |
| 2 «ما في طيبة» (ten-section grid) | removed; its content moves into the per-tab intros |
| 3 Script | stays (2 of 3) |
| 4 Reciter | stays (3 of 3) |

| Tab | Intro rows |
|---|---|
| الرئيسية | متابعة القراءة · وردك اليومي · اكتشف طيبة |
| المصحف | السور والأجزاء · البحث · طرق العرض |
| مصحفي | العلامات · التظليل والملاحظات · الختمة |
| الاستماع | اختر قارئًا · تتبّع الكلمة · الاستماع دون اتصال |
| القائمة | الصلاة والقبلة · الأذكار والأدعية · الحديث والسيرة والتقويم |

## Steps

1. [x] Plan and ADR draft (15 Dec 2026).
2. [x] Frames in `screens/frames/onboarding/` (`TabIntro*`, first-launch frames at «من ٣»), all «(بانتظار الموافقة)» (15 Dec 2026).
3. [x] Developer approves frames; ADR 0119 open questions keep the proposals (15 Dec 2026).
4. [x] State: `tabIntrosSeen` key in `mmkv.ts`; `tab-intro-state.ts` with `hasSeenTabIntro(id)`, `markTabIntroSeen(id)`, `seedTabIntrosForUpgrade()`; `completeOnboarding()` writes `[]`; `clear.ts` keeps the key, a device setting like `onboarding.completed` (ADR 0119). Tests: unseen by default, marked once, no-op re-mark, upgrade seeding, fresh install not seeded (15 Dec 2026).
5. [x] Registry `tab-intros.ts` + i18n `onboarding.tabIntro.*` in `ar.json` and `en.json` (remove `onboarding.tour.*`) (15 Dec 2026).
6. [x] Components, each with a colocated test (render, props, «حسنًا», RTL/LTR, roles and labels, Reduce Motion): `TabIntroRow`, `TabIntroSheet` (15 Dec 2026).
7. [x] `TabIntroGate` component (focus + blockers: force update, What's new, Discover tour step) and mount in the five tab root screens. Tests: shows on first focus, not again after dismiss, waits for each blocker, not on pushed screens. The gate claims the popup store atomically (`claimTabIntro`), so it never opens beside «What's new» (15 Dec 2026).
8. [x] Remove the tour route, screen, tile and tests; Language → Script; step label «من ٣» (15 Dec 2026).
9. [ ] Gates: `npm run lint && npx tsc --noEmit && npm test`; screenshots on the Android emulator against the frames.
10. [x] Spec §4 updated; ADR accepted (15 Dec 2026).
11. [x] `main` (Redesign v2, ADR 0116) merged in; ADR renumbered 0116 → 0119; ADR 0116 §7 amended: three first-launch steps, no tour (developer, 15 Dec 2026).
12. [x] Redraw in v2: `redesign-v2/OnboardV2Language` (+ `Dark`), `OnboardV2Script`, `OnboardV2Reciter` at «من ٣», `OnboardV2Tour` retired, `TabIntroV2{Home,Mushaf,MyQuran,Listen,Menu}` replacing the old-look `onboarding/TabIntro*`. Drawn and approved by the developer, 15 Dec 2026.
13. [x] After approval (15 Dec 2026): restyle `TabIntroSheet` / `TabIntroRow` to the v2 sheet (gradient tile icon, `v2-list` rows with accent icons, full-width button); gates; emulator check against the v2 frames. Done 15 Dec 2026: lint, tsc and the full suite pass (5 load-timeouts in three route and player files pass when run on their own). The emulator check of the restyled sheet is still to do: the shared emulator was in use by others.

Implementation goes to Haiku subagents, one step per brief; the orchestrator reviews each diff against the frames and ADR 0119.
