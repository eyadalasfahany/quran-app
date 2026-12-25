# ADR 0120 — Share ayat as an image

| | |
|---|---|
| **Date** | 2026-12-15 |
| **Status** | **Accepted** (developer, 15 Dec 2026); the v2 redraw (item 11) approved by the developer, 15 Dec 2026 · frames `AyahShareChoice`, `AyahShareImage`, `AyahShareImageLimit`, `AyahShareImageCard`, `AyahShareImageCardEnglish`, `AyahShareImagePalettes` |
| **Amends** | spec §12 (Reader, ayah actions); follows ADR 0116 (Redesign v2) for the look |
| **Was** | ADR 0118, renumbered 15 Dec 2026 (main took 0116 and 0117; 0118 is reading stats, 0119 onboarding) |
| **Content plan** | version table: `expo-sharing` |
| **Plan** | `docs/plans/ayah-share-image.md` |

## Context

The ayah sheet's «مشاركة» tile shares the ayah as text (`ayahShareText`: the stored Uthmani text, «﴿N﴾», the reference line). Readers send ayat to family groups and status updates as pictures. The developer shared a reference: a dark green card, the ayah centred in the Quran font in cream, a thin divider, then «آل عمران · الآية ٣».

## Decision

1. **Entry point.** «مشاركة» opens a choice: «مشاركة كنص» (today's text share, unchanged) or «مشاركة كصورة». No new tile, so the 4-column grid keeps its two rows. Offered wherever «مشاركة» is offered today (Hafs ayat; the non-Hafs sheet has no share tile).
2. **Range.** The image holds one ayah or a run of consecutive ayat **in one surah**. It opens with the tapped ayah as both start and end. At most **10 ayat**, and only as many as fit the tallest image at the smallest text size (item 4). «من» and «إلى» sit side by side in one row of 44 pt steppers (developer, 15 Dec 2026). The steppers stop at the limit and say why.
3. **Text, never altered.** Each ayah is `verses.text_uthmani` from content.db (Tanzil Hafs), exactly as stored, followed by « ﴿N﴾» with Arabic-Indic digits, the same marker the copy and share text use. The ayat are joined with one space and set as one centred paragraph in Amiri Quran (`quranFontFamily`, ADR 0090 decision 3). Nothing is trimmed, normalized, wrapped by hand or generated. The basmala is not added: content.db stores ayah 1 of each surah without it (the import keeps it in `chapters.bismillah_text`), and al-Fatiha's basmala is its ayah 1.
4. **Image.** PNG, **1080 px wide**. Its height follows the text: at least 1350 px (4:5) and at most 1920 px (9:16). The Quran text size steps down from 64 to 36 px (at 1080 px) until the text fits. The colours come from the chosen background (item 5), the same in light and dark mode.
5. **Background (developer, 15 Dec 2026).** A «الخلفية» row of six swatches above the range row picks the card's background. Each background sets its own ayat, divider and caption colours. The choice is remembered in MMKV (`reader.shareImageBackground`), and green is the default. These become new `shareCard*` tokens in `packages/design-tokens` (frame `AyahShareImagePalettes`):

   | Background | Card | Ayat | Divider | Caption |
   |---|---|---|---|---|
   | أبيض white | #ffffff | #13231f | #a07c33 | #5b6a64 |
   | أسود black | #0e0e0e | #f7f3ea | #c9a961 | #b9b6ad |
   | أخضر green (default, = `brandSurface`) | #1f4d40 | #f7f3ea | #c9a961 | #d9e2dd |
   | كحلي navy | #1b2a49 | #f7f3ea | #c9a961 | #c9d1e0 |
   | كريمي cream | #f3ead8 | #13231f | #a07c33 | #5b6a64 |
   | خوخي peach | gradient #f4c3a4 → #e08f69 (160°) | #2e1a12 | #7a4126 | #5a3424 |

6. **«بواسطة تطبيق طيبة» (developer, 15 Dec 2026).** A switch row, «إضافة «بواسطة تطبيق طيبة»» (`ToggleRow`), sits under the backgrounds. When it is on, a small line of text sits at the top of the card, centred: «بواسطة تطبيق طيبة» in Arabic, “via the Taybah app” in English. It is 24 px at 1080, in the background's caption colour at 85% opacity, 96 px from the top edge (in line with the side margins), placed so the ayat stay centred. It is **on by default**, and the choice is remembered in MMKV (`reader.shareImageMark`). It is never inside the ayat.

7. **Caption.** It follows the app language. Arabic: «آل عمران · الآية ١٣», or «آل عمران · الآيات ١٣–١٤» for a range. English: “Aal-i-Imraan · Ayah 13”, or “Aal-i-Imraan · Ayat 13–14” (the surah's `name_simple`, as `chapterDisplayName` shows it). The ayat stay Arabic in both. All strings are in `ar.json` and `en.json`.
8. **Rendering.** The image is a normal React Native view (the same component as the preview), laid out off screen at `1080 / PixelRatio` points wide and captured with `makeImageFromView` from `@shopify/react-native-skia`, which is already installed (ADR 0090). So the image is drawn by the same text engine and font as the reader. `react-native-view-shot` is not added.
9. **Sharing.** The PNG is written to the cache directory (`expo-file-system`, installed) and handed to the system share sheet with **`expo-sharing`** (`shareAsync`, `image/png`). React Native's `Share` cannot share a file on Android. Earlier share images in that folder are deleted before a new one is written.
10. **Release.** `expo-sharing` is a native module, so this ships in a **store build**, not an EAS Update.

## Consequences

- One new native dependency (`expo-sharing` 58.x, Expo SDK 58, MIT, released 26 Nov 2026). It goes in the content plan's version table.
- The text share does not change.
- The image is a picture of the Quran text. Its pixels come from the stored string and the bundled font, so the checksum rule still holds for the source. The screen reader label of the preview names the surah and the range.
- If `makeImageFromView` cannot capture an off-screen view on Android, the fallback is to capture the visible preview at its scale and upscale it. That would give a softer image, so step 1 of the plan checks it on the emulator before anything else is built.

## Amendment: Redesign v2 (approved by the developer, 15 Dec 2026)

11. **The v2 look (ADR 0116).** The frames are redrawn in the v2 system; behaviour, the range rules, the text rule and the
    image size do not change.
    - **Choice:** «مشاركة» opens a small v2 sheet (glass sheet, radius 28) titled «مشاركة الآية» with two rows in one grouped
      card: an icon tile, a title and a short line, and a chevron (`مشاركة كنص` · «نص الآية مع اسم السورة ورقمها»;
      `مشاركة كصورة` · «اختر الآيات والخلفية، ثم شارك الصورة»). It replaces the centred `ConfirmDialog`, so the dialog's
      `hideActions` prop is no longer needed and the font-size question from the first build is gone.
    - **Share sheet:** the v2 glass sheet; the preview card floats on the sheet with the v2 shadow (no grey box); «الخلفية» is
      a v2 group title (gold dot) over a grouped card of swatches (the chosen one gets a gold ring); the switch and the
      من/إلى row are grouped cards; the steppers are 44 pt round v2 icon buttons; «مشاركة الصورة» is the v2 brand pill.
    - **Card (the image):** the player long-ayah card and «آية اليوم» style. Dark backgrounds carry the player's girih
      pattern (`design-assets/player-v2/pattern.svg`, gold at 10%); white and cream carry the «آية اليوم» corner ornament
      (`design-assets/home-v2/ayah-ornament.svg`). The «﴿N﴾» marks take the accent colour (the ayah text itself keeps the
      ink colour and is never restyled inside). The divider is the «آية اليوم» one: two short gold lines and a diamond.
      «بواسطة تطبيق طيبة» becomes a small pill (chip) at the same place, 96 px from the top.

## Amendment: the app logo (developer, 16 Dec 2026)

12. **The logo, not the name.** The top mark is the Taybah app icon (`apps/mobile/assets/images/icon.png`), 176 px square at 1080, centred, 64 px from the top, with iOS-icon corners. The switch reads «إضافة شعار طيبة» / “Add the Taybah logo”. The words «بواسطة تطبيق طيبة» and “via the Taybah app” are not drawn. The icon is on by default and the choice stays in `reader.shareImageMark`. It is hidden from the screen reader; the card's label stays the caption.
    - **Backgrounds (replaces the table in item 5):**

      | Background | Card | Ayat | Accent (marks, divider) | Caption | Art |
      |---|---|---|---|---|---|
      | أبيض white | #fffdf8, stroke #eddfb9 | #13231f | #a07c33 | #5b6a64 | ornament |
      | أسود black | gradient #1d1f1e → #050606 (160°) | #f7f3ea | #e6c77e | #b9b6ad | pattern |
      | أخضر green (default) | gradient #2c6a57 → #112c25 (138°, the player card) | #fffdf8 | #e6c77e | #d9e2dd | pattern |
      | كحلي navy | gradient #2a3d66 → #111a30 (150°) | #f7f3ea | #e6c77e | #c9d1e0 | pattern |
      | كريمي cream | gradient #fffdf8 → #f5ead0 (180°, the v2 gold card), stroke #f3e3b5 | #1f4d40 | #a07c33 | #5b6a64 | ornament |
      | خوخي peach | gradient #f4c3a4 → #e08f69 (160°) | #2e1a12 | #7a4126 | #5a3424 | none |

    - **Code impact once approved:** the art is drawn with `react-native-svg` (already installed) from the two shared SVGs;
      `shareCardPalettes` gains `accent`, `chip`, `chipLine`, `chipInk`, `art` and `stroke`; `ShareChoiceDialog` becomes a
      sheet component. No new package, so still the one store build for `expo-sharing`.

13. **Text share and tafsir (developer, 16 Dec 2026).** «مشاركة كنص» presents the system share sheet only after the choice sheet has closed. iOS drops a share sheet presented while that modal is still up. A third row, «مشاركة مع التفسير», is shown when a tafsir is selected, that pack is installed, and this ayah has a passage. The message is the ayah share text unchanged, then the tafsir's name, the range the passage covers, and the passage with tags removed. The words are the stored passage. No row when nothing is selected, the pack is not installed, or this ayah has no passage.

## Amendment: two image shapes (developer, 25 Dec 2026)

14. **9:16 or 16:9.** A segmented control between the preview and «الخلفية» picks the image's shape: «طولية ٩:١٦» / “Portrait 9:16” (default) or
    «عرضية ١٦:٩» / “Landscape 16:9”. The choice is remembered (`reader.shareImageShape`). It replaces the size rule of item 4:
    - **Exact sizes.** The PNG is always 1080 × 1920 or 1920 × 1080. Before, a short text gave a 4:5 image (1080 × 1350) and only a long one reached 9:16.
    - **Text.** It starts at 76 px and steps down until it fits: to 36 px in 9:16 and to 28 px in 16:9. When it still does not fit, the range
      stops there, as in item 2. The card grows past its shape rather than cut an ayah; no single Hafs ayah needs it (2:282 fits both, at 46 and 41 px).
    - **16:9 layout.** The logo is 128 px, 56 px from the top; the side margin is 140 px; the girih pattern is one larger copy, so it has no seam.
      In 9:16 the logo sits 96 px from the top.
    - **Preview.** It keeps the same height for both shapes, so the controls do not move when the shape changes.
    - **Fixed with it.** The second corner ornament of the white and cream cards is at the bottom, as the frame draws it; the app drew it at the top.
    - Frames: `AyahShareImage`, `AyahShareImageWide`, `AyahShareImageCard`, `AyahShareImageCardWide` (new or changed parts wait for the developer's approval).
      JS only: it ships as an EAS Update.
