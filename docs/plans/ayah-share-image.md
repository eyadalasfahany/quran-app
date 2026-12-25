# Share ayat as an image

Branch `feat/ayah-share-image` (from `main`). ADR draft: `docs/adr/0120-ayah-share-as-image.md`. Spec §12 (Reader).

## Where things stand

- 25 Dec 2026: **two image shapes** (ADR 0120 item 14, developer): 9:16 and 16:9, exact sizes, remembered. Built and tested; every shape checked in a browser with the app's own components (112:1, 3:13, 2:282, ten ayat). **Not yet checked:** the captured PNG on a real phone.
- 15 Dec 2026: **step D (v2 restyle) built.** Brief `ayah-share-image/step-D-v2-restyle.md`; lint, tsc and the full suite pass (1,248 suites, 11,962 tests). On the Android emulator the v2 share sheet renders as the frame. Shared PNGs checked on the emulator: 1080 × 1350, green, navy, cream and white all match the frames (pattern on dark, corner ornament on light). **Not yet checked:** the choice sheet on a device, iOS.
- 15 Dec 2026: **v2 frames approved by the developer** («Approved, build it»).
- 15 Dec 2026: **Redesign v2 merged in; frames redrawn in v2.** `main` (1966d51a, ADR 0116) brought
  into the branch (the ayah actions sheet is unchanged on main). ADR renumbered 0118 → **0120**. The six share frames now use
  the v2 sheet, grouped cards, round steppers, brand pill, and the long-ayah / «آية اليوم» card style (ADR 0120 item 11).
  The code built earlier still has the first look: it changes to match only after the developer approves the v2 frames.
- 15 Dec 2026: **first look built and checked.** Steps A–C done; lint, tsc and all tests pass; on the Android emulator
  «مشاركة الصورة» opens the share sheet with a 1080 × 1350 PNG of 3:13 matching the frame.
- 15 Dec 2026: **frames and plan approved by the developer.** Building.

- 15 Dec 2026: the developer asked for a «بواسطة تطبيق طيبة» switch; when on, a small line sits at the top of the card. Frames redrawn.
- 15 Dec 2026: the developer asked for «من / إلى» in one row and a background colour row; frames redrawn.
- 15 Dec 2026: plan, ADR draft and frames drawn, all «(بانتظار الموافقة)». **Waiting for the developer to approve them.** No app code yet.
- Frames: `screens/frames/core/AyahShareChoice.html`, `AyahShareImage.html`, `AyahShareImageLimit.html`, `AyahShareImageCard.html`, `AyahShareImageCardEnglish.html`, `AyahShareImagePalettes.html`. Their Quran text is read from `apps/mobile/assets/db/tanzil-seed.db` (`verses.text_uthmani`), so it is the stored string byte for byte.
- Review: `design/core/AyahShareChoice/index.html`, `design/core/AyahShareImage/index.html`, `design/core/AyahShareImageLimit/index.html`, `design/core/AyahShareImageCard/index.html`, `design/core/AyahShareImagePalettes/index.html` (add `?theme=both&dir=both&sizes=compact%2Cexpanded`).

## What the reader gets

From the ayah sheet, «مشاركة» → «مشاركة كصورة» opens a sheet with a live preview of the image, a «الخلفية» row of six backgrounds, the «إضافة شعار طيبة» switch, and one row with the «من» and «إلى» steppers. «مشاركة» there opens the system share sheet with the PNG.

## Decisions to approve

| # | Question | Proposal |
|---|---|---|
| 1 | Where the choice lives | «مشاركة» opens a small dialog: «مشاركة كنص» / «مشاركة مع التفسير» (only when the selected tafsir is installed and this ayah has a passage) / «مشاركة كصورة» (frame `AyahShareChoice`). No new tile in the grid. |
| 2 | Range limits | Same surah only, at most 10 ayat, and only as much as fits a 1080 × 1920 image at 36 px text (frame `AyahShareImageLimit`). |
| 3 | Size and aspect | 1080 px wide PNG. Height is 1350 px (4:5) for short text and grows to 1920 px (9:16) at most. |
| 4 | Font | Amiri Quran for the ayat (the app's one Quran font). IBM Plex Sans Arabic for the caption. Both are bundled. |
| 5 | Colours | The reader picks one of six backgrounds (white, black, green, navy, cream, peach; ADR 0120 item 5). Green is the default, and the choice is remembered. Each has its own ayat, divider and caption colours, the same in light and dark mode. |
| 5b | Range row | «من» and «إلى» side by side in one row (developer, 15 Dec 2026). |
| 6 | Caption | Follows the app language: «آل عمران · الآية ١٣» / “Aal-i-Imraan · Ayah 13”. |
| 7 | App mark | A switch «إضافة شعار طيبة» (developer, 16 Dec 2026). When on, the Taybah app icon sits at the top of the card. On by default and remembered; ADR 0120 item 12. |
| 8 | Basmala | Not added. Only the chosen ayat. |

## How it is built

- **Text.** Read `verses.text_uthmani` for the range from content.db (a new `getVerseRange(surah, from, to)` in `features/reader/data/verses.ts`). Build the paragraph with a pure function `ayahImageText(verses)`: each text as stored + « ﴿N﴾», joined by a space. A unit test asserts that every stored string is a substring of the result, byte for byte.
- **Background.** Six palettes as `shareCard*` tokens in `packages/design-tokens/src/colors.ts` (the same in every theme). The choice is stored in MMKV `reader.shareImageBackground`, with green as the default; an unknown value falls back to green. Peach is a CSS `linear-gradient(160deg, …)` in the view's `backgroundImage` style (React Native 0.88), so it is part of the captured view and needs no package.
- **Card.** `AyahShareCard` (`features/reader/share/components/`) draws the card at a given width and text size: padding, the paragraph (`QuranText`, centred), the divider, the caption. The preview uses the same component scaled to the sheet's width.
- **Fit.** `useAyahImageFit` lays the paragraph out off screen at each step of 64, 58, 52, 46, 41, 36 px (at 1080 px) and takes the largest size whose card height is no more than 1920. When even 36 px doesn't fit, the range can't grow, and the end stepper's «+» is disabled with the note «لا يتّسع النص لصورة واحدة».
- **Capture.** `captureAyahImage(ref)` calls Skia's `makeImageFromView`, encodes the PNG and writes it to `Paths.cache/ayah-share/` with the `File` API (deleting older files first). It returns the file URI.
- **Share.** `expo-sharing` `shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle })`. A failure shows a FloatingNotice («تعذّرت مشاركة الصورة») and never crashes the sheet.
- **Route.** The choice dialog lives in `AyahActionsPanel`. «مشاركة كصورة» pushes `app/ayah-share/[verseKey].tsx`, a sheet route like tafsir (ADR 0013, 0020), at the full detent on compact windows and as a centred form sheet on expanded windows.

## Components (each in its own file with a colocated test)

| Component | Where | What |
|---|---|---|
| `ShareChoiceDialog` | `features/reader/share/components/` | The text-or-image choice, built on `ConfirmDialog` |
| `AyahShareCard` | same | The image card: ayat, divider, caption |
| `AyahSharePreview` | same | The card scaled to the sheet, with its accessibility label |
| `AyahRangeStepper` | same | One labelled «من − N +» half of the range row, with 44 pt buttons |
| `AyahRangeRow` | same | The two steppers side by side |
| `ShareBackgroundPicker` | same | The «الخلفية» radio group of six 44 pt swatches |
| (switch) | `shared/ui/ToggleRow` | Reused for «إضافة شعار طيبة»; no new component |
| `AyahShareLimitNote` | same | The note shown when a limit is reached |
| `AyahShareScreen` | `features/reader/share/screens/` | Composes the above, with no one-off UI |

Pure modules with tests: `ayah-image-text.ts`, `ayah-range.ts` (clamping start and end, the 10-ayah cap, the surah end), `share-caption.ts` (Arabic and English captions, singular and range), `share-backgrounds.ts` (the six palettes from the tokens, the stored choice and its fallback to green), `share-prefs.ts` (background and mark switch in MMKV, with defaults green and on), `capture-ayah-image.ts` (mocked Skia and file system).

## Steps (after approval)

1. **Spike on the emulator (first, small):** an off-screen 1080-px `AyahShareCard` captured with `makeImageFromView` on Android and iOS. Check the PNG size and that Amiri Quran's shaping matches the reader. If an off-screen view doesn't capture, use the fallback in ADR 0120.
2. `npx expo install expo-sharing`, add it to the content plan's version table, then `npx expo-doctor`, `node .github/scripts/npm-audit.mjs`.
3. Pure modules and their tests.
4. Components and tests.
5. Route, screen, and the choice in `AyahActionsPanel` (+ its test).
6. i18n strings in `ar.json` and `en.json`.
7. Gates: `npm run lint && npx tsc --noEmit && npm test && npx expo-doctor`. Then a visual check on the emulator against the frames, and a shared PNG opened in another app.
8. Spec §12: add an «Ayah share as image» bullet. ADR 0120 → Accepted.

Steps 3–6 go to Haiku implementer subagents, one brief each. The orchestrator reviews each diff against the frames and the ADR.

## Release

`expo-sharing` is native: this ships in a **store build** (the fingerprint changes), not `eas update`.

## Strings (draft)

| Key | ar | en |
|---|---|---|
| `reader.share.choiceTitle` | مشاركة الآية | Share ayah |
| `reader.share.asText` | مشاركة كنص | Share as text |
| `reader.share.asImage` | مشاركة كصورة | Share as image |
| `reader.share.imageTitle` | مشاركة كصورة | Share as image |
| `reader.share.from` | من | From |
| `reader.share.to` | إلى | To |
| `reader.share.fromLabel` | من الآية | From ayah |
| `reader.share.toLabel` | إلى الآية | To ayah |
| `reader.share.background` | الخلفية | Background |
| `reader.share.markToggle` | إضافة شعار طيبة | Add the Taybah logo |
| `reader.share.bg.white` | أبيض | White |
| `reader.share.bg.black` | أسود | Black |
| `reader.share.bg.green` | أخضر | Green |
| `reader.share.bg.navy` | كحلي | Navy |
| `reader.share.bg.cream` | كريمي | Cream |
| `reader.share.bg.peach` | خوخي | Peach |
| `reader.share.limitCount` | عشر آيات على الأكثر في الصورة | Up to 10 ayat in one image |
| `reader.share.limitFit` | لا يتّسع النص لصورة واحدة | The text won’t fit one image |
| `reader.share.shareButton` | مشاركة الصورة | Share image |
| `reader.share.failed` | تعذّرت مشاركة الصورة | Couldn’t share the image |
| `reader.share.captionOne` | {{surah}} · الآية {{n}} | {{surah}} · Ayah {{n}} |
| `reader.share.captionRange` | {{surah}} · الآيات {{from}}–{{to}} | {{surah}} · Ayat {{from}}–{{to}} |
| `reader.share.previewLabel` | معاينة الصورة: {{caption}} | Image preview: {{caption}} |
