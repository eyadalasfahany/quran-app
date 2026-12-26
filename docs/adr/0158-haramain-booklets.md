# 0158 — «الكتيبات»: the Presidency's Hajj and Umrah booklets in the guides

Date: 2026-12-26 · Status: **accepted** (developer, 26 Dec 2026: use the booklets, name them as the source, copy letter by letter, and link
the PDF; «separate books»; pages as pictures where the text cannot be taken 100%; zoom by pinching). Amends ADR 0126 and
0157. Frames `WorshipGuideBooks`, `WorshipBook`, `WorshipBookChapter`, `WorshipBookPages`.

## Decision

1. **A third part, «الكتيبات»,** in the Hajj and Umrah guides. The booklets are not mixed with the Ibn Baz steps: their authors differ.
   Source: رسالة الحرمين (risala.prh.gov.sa), the Presidency of Religious Affairs at the Two Holy Mosques.
2. **Four as text,** because the site has them typed: «صفة العمرة» and «التحقيق والإيضاح» (Ibn Baz), «المنهج لمريد العمرة والحج» and
   «أخطاء يرتكبها بعض الحجاج» (Ibn Uthaymeen). `tools/worship-guide/build_books.py` copies them, footnotes included; page hashes are pinned.
   Left out: the cover lines (shown as the title) and the printed list of page numbers.
3. **Verses are not copied.** The site types them in ordinary spelling, so each is matched to the Tanzil seed and to the reference
   printed beside it, and the app draws its own mushaf text (non-negotiable 1). One that does not match stops the build.
4. **Three as pages,** because only a PDF exists and its text comes out with letters out of order: «صفة العمرة مع أدعية مختارة»,
   «صفة الحج مع أدعية مختارة», «الحج خطوة بخطوة». 126 WebP pictures (7.5 MB, 1080 wide) in `design-assets/worship-books/`,
   served from R2 at `audio.taybah-app.com/guide/books/v1/`, downloaded as they are read and kept on the device. Pinch to zoom.
5. **Every booklet** shows its cover, author, a line on how it was copied, a button to the original PDF and a link to its page.
6. The text loads from JSON in the bundle (about 340 KB) only when a booklet is opened. No package, no native change: OTA.

## Consequences

- **Rights.** The Presidency's terms, as a search extract showed them (the page itself did not open), claim copyright on its texts and
  pictures. No written permission is held. The developer decided on 26 Dec 2026 to use the booklets with the source named. If the Presidency
  objects, remove the part by emptying `books.json` and deleting the R2 folder. The letter in `worship-guides-permission-letter.md` is still
  worth sending.
- The booklets record their authors' rulings; no madhhab label is added (ADR 0126 §4).
- Arabic only. Other languages exist on the site for most of them.

## Amended 26 Dec 2026: the page viewer's crash

The app crashed on a page picture. Ending a pinch, or a double tap, called `spring()` on the UI thread, where only worklets may run.

- The spring is made on the JS thread. `__tests__/worklet-calls.test.ts` now fails if any worklet in the app calls an app function that is not one.
- The picture zooms by a transform and keeps its layout size: a new size made React Native decode it again on every frame.
- The screen has its own `GestureHandlerRootView`, which Android needs for the zoom to work.
- A zoom that ends below 1.1× settles to fitted, and a zoom puts the pager back on its page, so page turning is never left stuck.
