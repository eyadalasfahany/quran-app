# Redesign v2 · Step 2d brief: Menu v3

ADR 0116. Frames (approved 14 Dec 2026): `screens/frames/redesign-v2/MenuV3.html` (dark), `MenuV3Light.html`.
Depends on step 1 (`V2GroupTitle`, `V2ListGroup`, `V2ListRow`, `V2Card`, `V2Ring`, `V2ProgressBar`).
Render to compare: `py -3 packages/design-tokens/scripts/frame-shot.py MenuV3 out.png`.

**Rules:** no data, hook or schema change; every entry keeps its current route and show/hide condition
(`duasAvailable`, `hadithEntry.menuCard`, `seerahCard`, `hijriAvailable`, azkar resume, the commented-out Names card
stays commented). Only `src/features/menu/**` and the i18n files change.

## Layout (`src/features/menu/screens/MenuScreen.tsx`)

1. Header: title «القائمة» (Amiri bold 30) with the subtitle «كل ما تحتاجه في مكان واحد» 13 muted, search button at the
   end (keep `testID="menu-search"`, `menu-title`).
2. **The prayer card leaves the Menu** (`MenuSalahCard` no longer rendered; Home's hero opens Salah). Keep the
   component file only if something else imports it; otherwise delete it with its test.
3. **تابع** (`V2GroupTitle tone="gold"`): a 2-column grid (3 at medium/expanded via `useWindowClass()`):
   - continue reading (brand-green card, Amiri surah, «الآية · صفحة»): today's `reading` preview data;
   - azkar resume (`V2Card`, gold icon square, `V2Ring` 40 with the percent, title, caption): today's `resume` data,
     only when it shows today;
   - Qibla (`V2Card`, title + today's qibla preview text if the menu already has one, else its current subtitle);
   - Misbaha (`V2Card`, title + its current subtitle; a count only if `useMenuPreviews` already provides one).
4. **العبادة** gold, **القرآن** green, **المعرفة** blue, **التطبيق** neutral: each a `V2GroupTitle` + one `V2ListGroup` of
   `V2ListRow`s with the group's tone, in the frame's order:
   - العبادة: الأذكار · الأدعية (when available) · كيفية الصلاة · الأذكار المفضلة · التذكيرات.
   - القرآن: المصحف · الختمة (subtitle from today's khatma preview; a `V2ProgressBar` under it when the preview has a
     fraction) · الاستماع · مصحفي.
   - المعرفة: الحديث (when `hadithEntry.menuCard`) · السيرة (when `seerahCard`) · اكتشف طيبة.
   - التطبيق: الإعدادات · المصادر والشكر.
   Row icons: the same `ICON` entries the cards use today. Subtitles: today's preview strings.
   `MenuHadithCard`, `MenuDuasCard`, `SeerahMenuCard` render cards today: give each a row form (a `variant="row"` prop
   or a small `…MenuRow` sibling file, whichever is less code) so the conditions stay in one place.
5. **التقويم** rose: one `V2Card` split in two (Hijri date block with Amiri date and the Gregorian line · moon block with
   its preview), each half pressable to its route (`/hijri`, `/moon`); the Hijri half only when `hijriAvailable`
   (otherwise the moon block takes the full width).
6. Bottom padding clears the tab bar (keep the current helper).

`MenuSection` and `MenuCard` are replaced by the V2 components: delete them and `menuTone.ts` with their tests once
nothing imports them (grep first). Keep every existing `testID` that tests or e2e flows use (`menu-section-*` go on the
group containers).

## i18n (ar + en)

`menu.subtitle` «كل ما تحتاجه في مكان واحد» / "Everything in one place". Group titles: reuse `menu.sections.*`; if the
frame's wording differs («تابع», «المعرفة»), change the Arabic value only after checking no other screen uses the key.

## Tests and gates

`MenuScreen.test.tsx`: every entry present with its route, every condition (duas/hadith/seerah/hijri/azkar resume) on
and off, the prayer card gone, Arabic/English, `header` roles on group titles. New row/variant components: their own
tests. From `apps/mobile` in **PowerShell**: `npm run lint; npx tsc --noEmit; npx jest src/features/menu`.
Report files, real gate output, deviations.
