# 0119 — Onboarding by tab: a short first launch, then one intro per tab

Date: 2026-12-15 · Status: accepted (developer approved the frames, 15 Dec 2026) · Relates to ADR 0010 (frames first), ADR 0012 (HIG), ADR 0032 (tabs), ADR 0036 and ADR 0051 (layouts), ADR 0053 («اكتشف طيبة»), ADR 0103 (What's new), ADR 0094 (force update), ADR 0107 (fiqh tab). Amends ADR 0116 (Redesign v2) decision 7: first launch has three steps and no «ما في طيبة» tour, so `OnboardV2Tour` is retired; the per-tab intros take its place (developer, 15 Dec 2026, after Redesign v2 was merged). Numbered 0119 because 0116–0118 were taken on `main`.

## Context

First launch runs four screens: Language → «ما في طيبة» (a grid of ten sections) → Script → Reciter. The second screen describes the whole app before the person has seen any of it, and the descriptions are forgotten by the time they reach the tab. The developer asked for onboarding by tab: a short first launch, then a short intro the first time each tab is opened, shown once per tab and remembered on the device.

## Decision

1. **First launch keeps three screens: Language → Script → Reciter.** These set preferences the app needs before it can show anything. The whole-app tour (`OnboardTour`, route `/(onboarding)/tour`, `OnboardingTourScreen`, `OnboardingTourTile`, the `onboarding.tour.*` strings) is removed. Language continues to Script; Script's back goes to Language; the step label reads «الخطوة n من ٣».

2. **One intro per tab.** The first time a tab's root screen gets focus, a sheet (`TabIntroSheet`) rises over it: the tab's icon, its name, one line, three rows (icon, short title, one line) and «حسنًا». The five tabs and their rows:
   - **الرئيسية** «يومك مع القرآن في مكان واحد»: متابعة القراءة · وردك اليومي · اكتشف طيبة.
   - **المصحف** «السور والأجزاء والبحث»: السور والأجزاء · البحث · طرق العرض.
   - **مصحفي** «ما حفظته لنفسك في مكان واحد»: العلامات · التظليل والملاحظات · الختمة.
   - **الاستماع** «قرّاء كثيرون، والكلمة تتبع التلاوة»: اختر قارئًا · تتبّع الكلمة · الاستماع دون اتصال.
   - **القائمة** «كل أقسام طيبة»: الصلاة والقبلة · الأذكار والأدعية · الحديث والسيرة والتقويم.
   The fiqh tab (ADR 0107, dev preview) has no intro for now; adding one later is one registry entry.

3. **One registry in code.** `apps/mobile/src/features/onboarding/tab-intros.ts` lists `{ id, tab, icon, titleKey, lineKey, rows: [{ icon, titleKey, lineKey }] }`. `id` is the stored key (`home`, `mushaf`, `my-quran`, `listen`, `menu`).

4. **Seen state (MMKV, `storageKeys.tabIntrosSeen` = `onboarding.tabIntrosSeen`).** A JSON array of ids. Any dismissal marks the tab seen: «حسنًا», the swipe down, Android back or a tap on the scrim. Re-marking is a no-op. It is local only and, like `onboarding.completed`, a device setting: «مسح البيانات» keeps it (`clear.ts` keeps onboarding, ADR 0027), so the intros do not come back after clearing personal data.

5. **Upgrades.** `completeOnboarding()` writes `[]` to `tabIntrosSeen`. When the app starts with onboarding complete and the key absent, the person installed before this change: every id is written as seen, so upgraders see no intros. (Open question 1.)

6. **When it may show.** Only on a tab root inside `(main)`, never on a stack screen pushed above it or a deep link into one; one sheet at a time; never while the force-update popup (ADR 0094), the What's-new dialog (ADR 0103) or an «اكتشف طيبة» tour step (ADR 0053) is showing. If a blocker is up, the intro waits and shows when it clears, if the tab still has focus; otherwise it shows the next time the tab gets focus. The intro and «What's new» each claim the shared popup store in the same step as they decide to open (`claimTabIntro`, `setWhatsNewVisible`), so on first arrival at Home the two never open together: the intro shows first and «What's new» follows when it closes (found on the Android emulator, 15 Dec 2026).

7. **Layout and motion.** Compact and medium windows: a bottom sheet with a grabber. Expanded and landscape: the same content as a centred card, 480 pt wide at most. Layout reads `useWindowClass()`, never device checks. The sheet slides up; under Reduce Motion it fades. VoiceOver and TalkBack read the title first; focus is trapped in the sheet while it shows. No new tokens.

8. **Frames first.** `TabIntroHome`, `TabIntroMushaf`, `TabIntroMyQuran`, `TabIntroListen`, `TabIntroMenu` in `screens/frames/onboarding/`, with the three first-launch frames updated to «من ٣». All carry «(بانتظار الموافقة)» until approved.

## Consequences

- First launch drops from four screens to three, and the section grid goes away.
- Each tab explains itself where the person is looking at it. The copy is information only; nothing in the sheet navigates.
- «اكتشف طيبة» stays as it is. The Home intro points at its card; the two never show at once.
- Spec §4 (app structure, onboarding routes) and §6's MMKV row are updated when this ADR is accepted.

## Open questions (resolved 15 Dec 2026)

The developer approved the frames as drawn («Approve, build it») without changing these, so the proposals stand:

1. Upgraders see no intros (§5).
2. The Salah screen gets no intro for now; adding one later is one registry entry.
3. The copy in §2 ships as drawn.
