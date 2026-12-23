# Step A — pure modules, preferences and strings (ayah share as image)

Repo: `C:/tbs` (git worktree, branch `feat/ayah-share-image`). Work only inside `C:/tbs/apps/mobile`. Do not commit, do not switch branches, do not install packages. ADR: `docs/adr/0120-ayah-share-as-image.md`. Plan: `docs/plans/ayah-share-image.md`.

Rules: Quran text is never altered (no trim, normalize or edit). Every string goes in `src/core/i18n/locales/ar.json` and `en.json`. One module per file with a colocated `*.test.ts`. Follow existing style (2-space indent, single quotes, named exports, `@/` imports).

Already done (do not redo): `packages/design-tokens/src/colors.ts` exports `shareCardBackgroundKeys`, `ShareCardBackgroundKey`, `ShareCardPalette`, `shareCardPalettes`, `defaultShareCardBackground` (import from `@quran/design-tokens`). `expo-sharing` is installed.

## 1. `src/core/storage/mmkv.ts`

Add to `storageKeys` (next to the other reader keys, with a one-line comment citing ADR 0120):

```ts
shareImage: {
  background: 'reader.shareImageBackground',
  mark: 'reader.shareImageMark',
},
```

## 2. New folder `src/features/reader/share/`

### `ayah-image-text.ts`

```ts
import { formatNumber } from '@/core/i18n';

export type ShareVerse = { verseNumber: number; textUthmani: string };

/** The image's paragraph (ADR 0120 item 3): each ayah exactly as stored, then « ﴿N﴾» in Arabic digits, joined by one space. */
export function ayahImageText(verses: readonly ShareVerse[]): string
```
Implementation: `verses.map((v) => `${v.textUthmani} ﴿${formatNumber(v.verseNumber, 'ar')}﴾`).join(' ')`.
Tests: one ayah → `'<text> ﴿٢﴾'`; three ayat joined with exactly one space; every input string appears byte for byte in the output (use a text with diacritics and `ۖ`, and one with a leading/trailing space that must be kept); empty list → `''`.

### `ayah-range.ts`

```ts
export const MAX_SHARE_AYAT = 10;
export type AyahRange = { start: number; end: number };
export type RangeLimit = 'count' | 'fit' | null;

export function initialRange(verseNumber: number): AyahRange; // { start: n, end: n }
/** Largest allowed end: start + 9, the surah's last ayah, and the fit limit (null = none), never below start. */
export function maxEnd(start: number, versesCount: number, fitMaxEnd: number | null): number;
/** Moves start by delta (−1 or 1) within 1…versesCount. End is pushed up to start, and pulled down to start + 9. */
export function stepStart(range: AyahRange, delta: -1 | 1, versesCount: number): AyahRange;
/** Moves end by delta within start…maxEnd(start, versesCount, fitMaxEnd). */
export function stepEnd(range: AyahRange, delta: -1 | 1, versesCount: number, fitMaxEnd: number | null): AyahRange;
export function canStep(range: AyahRange, versesCount: number, fitMaxEnd: number | null): {
  startDown: boolean; startUp: boolean; endDown: boolean; endUp: boolean;
};
/** Why end can't grow: 'count' at 10 ayat, 'fit' at the fit limit, null when it can grow or is the surah's last ayah. */
export function endLimit(range: AyahRange, versesCount: number, fitMaxEnd: number | null): RangeLimit;
```
Rules: `canStep`: startDown = start > 1; startUp = start < versesCount; endDown = end > start; endUp = end < maxEnd(...). `endLimit`: null if end >= versesCount; 'count' if end − start + 1 >= MAX_SHARE_AYAT; 'fit' if fitMaxEnd !== null && end >= fitMaxEnd; else null.
Tests: every function, including the surah end (a 7-ayah surah), the 10-ayah cap, start pushed past end, start moved down by 1 when the range is already 10 ayat (end pulled down), the fit limit, clamping at 1.

### `share-caption.ts`

```ts
import type { TFunction } from 'i18next';
import { formatNumber } from '@/core/i18n';
import type { AyahRange } from './ayah-range';

/** «آل عمران · الآية ١٣», «آل عمران · الآيات ١٣–١٤», "Aal-i-Imraan · Ayah 13" (ADR 0120 item 7). */
export function shareCaption(t: TFunction, surahName: string, range: AyahRange, locale: 'ar' | 'en'): string;
```
Single ayah → `t('reader.share.captionOne', { surah, n })`; range → `t('reader.share.captionRange', { surah, from, to })`, numbers through `formatNumber(n, locale)`. Tests with the real i18n instance in both languages (see how other tests switch language, e.g. `grep -rn "changeLanguage" src --include=*.test.ts*`).

### `share-prefs.ts`

Follow `src/features/duas/data/show-arabic.ts` exactly (try/catch around storage).
```ts
export function readShareBackground(): ShareCardBackgroundKey; // stored value if it is one of shareCardBackgroundKeys, else defaultShareCardBackground
export function saveShareBackground(key: ShareCardBackgroundKey): ShareCardBackgroundKey;
export function readShareMark(): boolean; // default true: only a stored false turns it off
export function saveShareMark(value: boolean): boolean;
```
Tests like `show-arabic.test.ts`: defaults (green, true), save and read back, an unknown stored string reads as green.

### `ayah-image-fit.ts`

All sizes are in image pixels (the image is 1080 wide).
```ts
export const IMAGE_WIDTH = 1080;
export const MIN_IMAGE_HEIGHT = 1350; // 4:5
export const MAX_IMAGE_HEIGHT = 1920; // 9:16
export const QURAN_TEXT_SIZES = [64, 58, 52, 46, 41, 36] as const;
export const QURAN_LINE_HEIGHT = 2.05; // × font size
export const CARD_PADDING_X = 96;
export const CARD_PADDING_TOP = 96;
export const CARD_PADDING_BOTTOM = 80;
export const CARD_GAP = 44;
export const RULE_WIDTH = 240;
export const RULE_HEIGHT = 2;
export const CAPTION_SIZE = 30;
export const MARK_SIZE = 24;
export const MARK_TOP = 96;
/** Extra top padding when the «بواسطة تطبيق طيبة» line is shown, so long text never runs under it. */
export const MARK_CLEARANCE = 88;

/** The next smaller Quran text size, or null at the smallest. */
export function nextTextSize(current: number): number | null;
/** Whether a card this tall (image px) fits the tallest image. */
export function fitsImage(height: number): boolean; // height <= MAX_IMAGE_HEIGHT
/** Image px → layout points for a card drawn `width` points wide. */
export function toPoints(px: number, width: number): number; // px * width / IMAGE_WIDTH
/** Layout points → image px. */
export function toImagePx(points: number, width: number): number; // points * IMAGE_WIDTH / width
```
Tests for each.

### `capture-ayah-image.ts`

```ts
import { ImageFormat, makeImageFromView } from '@shopify/react-native-skia';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { RefObject } from 'react';
import type { View } from 'react-native';

/** `taybah-3-13.png`, `taybah-3-13-14.png`. */
export function shareFileName(surah: number, start: number, end: number): string;
/** Captures the view as a PNG in the cache folder `ayah-share/` (older images there are deleted first). Returns its URI. Throws when the capture fails. */
export async function captureAyahImage(ref: RefObject<View | null>, fileName: string): Promise<string>;
/** Opens the system share sheet with the PNG. Throws when sharing is unavailable. */
export async function shareAyahImage(uri: string, dialogTitle: string): Promise<void>;
```
captureAyahImage: `const image = await makeImageFromView(ref)`; null → `throw new Error('capture failed')`; `const bytes = image.encodeToBytes(ImageFormat.PNG)`; `const dir = new Directory(Paths.cache, 'ayah-share')`; `if (dir.exists) dir.delete()`; `dir.create()`; `const file = new File(dir, fileName)`; `file.create()`; `file.write(bytes)`; return `file.uri`. Check the real API names in `node_modules/expo-file-system/build/*.d.ts` and `node_modules/@shopify/react-native-skia/lib/typescript/src/skia/core/Image.d.ts`; if a name differs, use the real one and say so in your report.
shareAyahImage: `if (!(await Sharing.isAvailableAsync())) throw new Error('sharing unavailable')`; then `await Sharing.shareAsync(uri, { dialogTitle, mimeType: 'image/png', UTI: 'public.png' })`.
Tests: `jest.mock` Skia, expo-file-system and expo-sharing (look first at `jest.setup.ts` and existing mocks, `grep -rn "jest.mock('expo-file-system'" src`). Cover: file name, capture writes the PNG bytes and returns the URI, an existing folder is deleted first, a null image throws, sharing unavailable throws, shareAsync gets the options above.

## 3. Strings

Add a new object `reader.share` to both locale files (keep the JSON key order style of the files; Arabic first file, English second):

| key | ar | en |
|---|---|---|
| choiceTitle | مشاركة الآية | Share ayah |
| asText | مشاركة كنص | Share as text |
| asImage | مشاركة كصورة | Share as image |
| cancel | إلغاء | Cancel |
| imageTitle | مشاركة كصورة | Share as image |
| close | إغلاق | Close |
| from | من | From |
| to | إلى | To |
| fromLabel | من الآية | From ayah |
| toLabel | إلى الآية | To ayah |
| decrease | {{label}} السابقة | Previous {{label}} |
| increase | {{label}} التالية | Next {{label}} |
| background | الخلفية | Background |
| bg.white | أبيض | White |
| bg.black | أسود | Black |
| bg.green | أخضر | Green |
| bg.navy | كحلي | Navy |
| bg.cream | كريمي | Cream |
| bg.peach | خوخي | Peach |
| markToggle | إضافة «بواسطة تطبيق طيبة» | Add “via the Taybah app” |
| mark | بواسطة تطبيق طيبة | via the Taybah app |
| limitCount | عشر آيات على الأكثر في الصورة الواحدة | Up to 10 ayat in one image |
| limitFit | لا يتّسع النص لصورة واحدة | The text won’t fit one image |
| shareButton | مشاركة الصورة | Share image |
| failed | تعذّرت مشاركة الصورة | Couldn’t share the image |
| captionOne | {{surah}} · الآية {{n}} | {{surah}} · Ayah {{n}} |
| captionRange | {{surah}} · الآيات {{from}}–{{to}} | {{surah}} · Ayat {{from}}–{{to}} |
| previewLabel | معاينة الصورة: {{caption}} | Image preview: {{caption}} |

(`bg.*` means a nested `bg` object.) If a test checks that ar and en have the same keys, it must still pass.

## Gates (run from `C:/tbs/apps/mobile`)

`npx jest src/features/reader/share src/core/storage` then `npx tsc --noEmit` then `npx eslint src/features/reader/share src/core/storage src/core/i18n`. Fix everything they report in your files. Report: files changed, the commands with their real final output lines, and anything you could not do.
