# Brief: tab-intro seen state, registry and strings (plan steps 4–5, ADR 0119)

Work only in `C:/tbo/apps/mobile` (git worktree, branch `feat/tab-onboarding`). Do not commit. Do not touch any other folder.
Read first: `docs/adr/0119-onboarding-by-tab.md`, `apps/mobile/CLAUDE.md`, and the five frames
`screens/frames/onboarding/TabIntro{Home,Mushaf,MyQuran,Listen,Menu}.html` (copy is the source for the Arabic strings).

## 1. Storage key

`src/core/storage/mmkv.ts`: add `tabIntrosSeen: 'onboarding.tabIntrosSeen'` right after `onboardingCompleted`, with a
one-line comment: JSON array of tab ids whose intro was dismissed (ADR 0119). Device setting, kept by «مسح البيانات».
Do **not** add it to `PERSONAL_STORAGE_KEYS` in `src/core/db/user/clear.ts`. Add one line to that file's doc comment's
"kept" list: "the tab intros seen".

## 2. `src/features/onboarding/tab-intro-state.ts` (new) + `tab-intro-state.test.ts`

```ts
export const TAB_INTRO_IDS = ['home', 'mushaf', 'my-quran', 'listen', 'menu'] as const;
export type TabIntroId = (typeof TAB_INTRO_IDS)[number];
export function readSeenTabIntros(): TabIntroId[]      // parse the JSON; missing, invalid JSON or non-array -> []; drop unknown ids
export function hasSeenTabIntro(id: TabIntroId): boolean
export function markTabIntroSeen(id: TabIntroId): void // no write when already seen
export function seedTabIntrosForUpgrade(): void        // if isOnboardingComplete() && key absent -> write all TAB_INTRO_IDS
```

`onboarding-state.ts` `completeOnboarding()` also writes `'[]'` to `tabIntrosSeen` **only when the key is absent**.

Tests (use the real `storage` like `onboarding-state.test.ts`; clear the keys in `beforeEach`):
- unseen by default; `markTabIntroSeen('home')` -> seen; other tabs still unseen
- marking twice keeps one entry (assert stored array)
- invalid JSON / unknown ids are ignored
- `seedTabIntrosForUpgrade`: onboarding complete + key absent -> all five seen
- fresh install: `completeOnboarding()` then seed -> nothing seen
- onboarding not complete -> seed writes nothing
- `clearLocalUserData`-style check: `PERSONAL_STORAGE_KEYS` does not contain the key

## 3. Call the upgrade seed once at start

Find where `app/_layout.tsx` (or `app/index.tsx`) decides the onboarding redirect; call `seedTabIntrosForUpgrade()` once,
synchronously, before the first redirect (in `app/index.tsx` before `isOnboardingComplete()` is fine). Update its test if one exists.

## 4. Registry `src/features/onboarding/tab-intros.ts` (new) + `tab-intros.test.ts`

```ts
import type { IconName } from '@/shared/ui';
export type TabIntroRowDef = { icon: IconName; titleKey: string; lineKey: string };
export type TabIntroDef = { id: TabIntroId; icon: IconName; titleKey: string; lineKey: string; rows: readonly [TabIntroRowDef, TabIntroRowDef, TabIntroRowDef] };
export const TAB_INTROS: Record<TabIntroId, TabIntroDef>
```

Keys: `onboarding.tabIntro.<key>.title`, `.line`, `.rows.0.title`, `.rows.0.line` … `.rows.2.line`, where `<key>` is
`home`, `mushaf`, `myQuran`, `listen`, `menu`. Tab icons: reuse the tab bar's — `{ ios: symbol, android: androidIcon }`
from `src/core/layout/destinations.ts`. Row icons (must type-check as `IconName`; if a name fails, pick the closest that does and say so):

| tab | row 0 | row 1 | row 2 |
|---|---|---|---|
| home | arrow.uturn.backward / history | checkmark.circle / check_circle | sparkles / auto_awesome |
| mushaf | list.bullet / format_list_bulleted | magnifyingglass / search | rectangle.split.2x1 / vertical_split |
| myQuran | bookmark / bookmark | pencil / edit | checkmark.circle / check_circle |
| listen | person / person | waveform / graphic_eq | arrow.down.circle / download |
| menu | moon.stars / mosque | circle.dotted / scatter_plot | quote.opening / format_quote |

Test: every id has an entry, every key exists in both `ar.json` and `en.json` with a non-empty string.

## 5. Strings in `src/core/i18n/locales/ar.json` and `en.json`

Under `onboarding.tabIntro`, plus `onboarding.tabIntro.ok` = «حسنًا» / "OK". Arabic is byte-for-byte the frame text.
English (already approved for the LTR frames):

- home: "Home" · "Your day with the Quran, in one place." · rows: "Continue reading" / "Go back to the last ayah you read in one tap." · "Your daily wird" / "Your progress on today's goal and your khatma." · "Discover Taybah" / "A short tour of the features, step by step."
- mushaf: "Mushaf" · "Surahs and juz, and search in the Quran." · "Surahs and juz" / "Switch between them at the top of the list." · "Search" / "Search by a word from the ayah or a surah name." · "Reading modes" / "Mushaf, reading or focus, from reading settings."
- myQuran: "My Quran" · "What you saved for yourself, in one place." · "Bookmarks" / "Keep your place at any ayah." · "Highlights and notes" / "Long-press an ayah to highlight it or write a note." · "Khatma" / "A khatma plan with a daily reminder."
- listen: "Listen" · "Many reciters, and the words follow the recitation." · "Choose a reciter" / "Search for a reciter or filter the list." · "Follow along" / "With reciters who have word timings." · "Listen offline" / "Download surahs to listen without internet."
- menu: "Menu" · "Every part of Taybah." · "Prayer and Qibla" / "Prayer times, the adhan and the Qibla direction." · "Azkar and duas" / "The day's azkar with a counter, and duas from the Quran and Sunnah." · "Hadith, Seerah and calendar" / "Hadith books, the Seerah, the Hijri date and the moon."

For titles, use the same text as the existing `tabs.*` strings. Keep JSON key order tidy and the file's formatting.

## 6. Popup store flag

`src/features/whats-new/store.ts`: add `whatsNewVisible: boolean` + `setWhatsNewVisible`. In
`components/WhatsNewGate.tsx`, set it with a `useEffect` on `announcement !== null` (and false on unmount). Add a test case
to `WhatsNewGate.test.tsx` and `store.test.ts`.

## Gates (from `apps/mobile`)

`npm run lint && npx tsc --noEmit && npx jest src/features/onboarding src/features/whats-new src/core/db/user src/core/storage app`
Report: files changed, the commands and their real output (last lines), anything you could not do.
