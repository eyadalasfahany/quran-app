# Worship guides: صلاة · حج · عمرة · صيام (ADR 0126, draft)

Status: **approved, building** (developer, 17 Dec 2026: «Start building»). Revised the same day: separate screens and Menu rows, no parent tab row. English shows the Arabic quote with a note.
Branch `feat/worship-guides` from `main` (0d787adf). Amends ADR 0101 (How to pray) and ADR 0111 (أحكام).

## Where things stand

- [x] 17 Dec 2026: read ADR 0101, 0111, 0116, the `prayer-guide` feature and frames; checked source licences.
- [x] 17 Dec 2026: this plan, ADR 0126 draft, frames `WorshipGuide*` «(بانتظار الموافقة)».
- [x] 17 Dec 2026: developer approved the sources, outlines and frames («Start building»).
- [x] 17 Dec 2026: steps 1–2 built (tabbed screen), then revised by the developer to separate screens (step 3 brief).
- [ ] Developer: ask the Ibn Baz Foundation for written confirmation (§2.2), or accept the site's footer as the record.
- [x] 26 Dec 2026: fuller Hajj and Umrah guides, questions and «أحكام وأسئلة» (ADR 0157, §7).
- [x] 26 Dec 2026: fuller guides (ADR 0157) pushed to `main` (`0a770b47`) and published by OTA to the 1.0.8 store builds: iOS (29) group `8a0de0c7`, Android (34) group `df35f5f2`.
- [ ] 26 Dec 2026: «الكتيبات», the Presidency's booklets (ADR 0158, `worship-guides-step6-brief.md`): built; the 126 pages are on R2; every quoted verse is tested against the seed. Next: the OTA, then a look on a device (pinch, swipe direction in English).
- [ ] Developer: read the 76 answers and approve the frames `WorshipGuideUmrah` and `WorshipGuideRulings`.
- [ ] Developer: send the permission letter (`worship-guides-permission-letter.md`) to the Presidency.
- [ ] Developer: drawings for tawaf, sa'y and the miqats (§4).
- [ ] Build steps (§6), one at a time, each through a Haiku implementer and a diff review.

## 1. Structure: one screen per guide (revised, developer, 17 Dec 2026)

The first draft put the four guides under one «دليل العبادات» screen with a parent tab row. The developer chose
instead: **no parent tab row; each guide is its own screen with its own Menu row.**

- **Menu (MenuV3, العبادة):** «كيفية الصلاة» stays exactly as on `main`; right after it, «كيفية الحج» (مناسك الحج
  خطوة بخطوة), «كيفية العمرة» (مناسك العمرة خطوة بخطوة) and «كيفية الصيام» (الصيام خطوة بخطوة).
- **كيفية الصلاة is untouched:** same route (`/prayer-guide`), screen, segments (الوضوء / الصلاة / أحكام) and content.
- **The three new guides** share one route, `/worship-guide/[guide]` with `guide` = `hajj` | `umrah` | `siyam`
  (`taybah://worship-guide/hajj`); an unknown value returns to the Menu. Each screen: top bar with its own title and
  «٣ من ١١», the numbered step strip, then the step page (sketch slot, «الخطوة ٣», title, the source's words, «قل» cards
  from Hisn al-Muslim, a source line) and the bottom row (previous, «الخطوة التالية», «تم» on the last step).
- **Layout by window size** (non-negotiable 5): `ContentColumn` centres the column on wide windows, as in the prayer
  guide.
- Nothing is persisted: the step resets when the screen closes (v1 local-only; reading position, not user data).

## 2. Sources (proposed; nothing is written by us)

Non-negotiable 6 holds: no rite, ruling or dua is written or paraphrased by Taybah. Two kinds of text appear:

### 2.1 What is said: Hisn al-Muslim (OpenDua) — already licensed

Same pipeline as the prayer guide: `tools/prayer-guide/build_texts.py` (extended, or a sibling
`tools/worship-guide/build_texts.py`) copies the entries byte for byte from the pinned OpenDua catalogue (ADR 0031,
0038) into `data/texts.ts`. Each card shows the Arabic, its count, and «حصن المسلم · N»; English UI adds OpenDua's
transliteration and English. Licence: OpenDua's English, transliteration and structure CC BY 4.0, no claim over the
Arabic (already in `docs/content-plan.md`, row OpenDua). Entries (OpenDua browse numbering = classic Hisn numbering;
**to be re-checked against the pinned v0.0.4 file on the Mac**, the current download is v0.0.5):

| Use | Hisn chapter · entry |
|---|---|
| Talbiyah (ihram) | 115 · 233 |
| Takbir passing the Black Stone | 116 · 234 |
| Between the Yemeni corner and the Black Stone | 117 · 235 |
| On Safa and Marwah | 118 · 236 |
| Day of Arafah | 119 · 237 |
| At al-Mash'ar al-Haram (Muzdalifah) | 120 · 238 |
| Takbir at each jamrah | 121 · 239 |
| Breaking the fast | 68 · 176, 177 |
| For the one who gives you iftar | 73 · 184 |
| Fasting and someone is rude to you | 75 · 186 |
| Sighting the new crescent | 67 · 175 |

**Built 19 Dec 2026** (`tools/worship-guide/build_texts.py`, catalogue sha256 checked against the pin; all 9 texts
byte-equal to the catalogue): talbiyah 233 (عمرة and حج الإحرام) · Safa and Marwah 236, the tahlil and takbir and the
tahlil ×3 (السعي) · Arafah 237 · crescent 175 · iftar 176, 177 and 184 · «إني صائم» 186. **Left out:** 234, 238, 239 and
185 narrate what the Prophet ﷺ did and have no words to say; 235 («ربنا آتنا في الدنيا حسنة…») and the verse that opens
236 are Quran, and the guides show no Quran text (ADR 0014, ADR 0101 §2).

**The books' PDFs have no usable text (19 Dec 2026):** «التحقيق والإيضاح» (binbaz.org.sa/books/pdf/32727) uses fonts
whose text extracts as garbage, and «رسالتان موجزتان» (books/pdf/458) is an OCR scan with errors. Neither can be
quoted byte for byte. **Developer, 20 Dec 2026:** quote the typed pages on binbaz.org.sa instead (§2.2).

### 2.2 What is done: Ibn Baz's pages on binbaz.org.sa — quoted word for word

**Built 20 Dec 2026; the developer approved all 23 quotes the same day.** `tools/worship-guide/build_sources.py` writes `data/sourceTexts.ts`: 23 quotes, one per step,
from 8 pages. Each step shows «المصدر: ابن باز، «<page title>»، موقع الشيخ ابن باز».

| Guide | Page | Steps |
|---|---|---|
| عمرة | article 196 «أعمال مناسك العمرة» (مجموع الفتاوى 17) | all 6 |
| حج | article 180 «توصيات للحجاج وغيرهم» (مجموع الفتاوى 16) | all 11 |
| صيام | fatwa 10439 «ثبوت الشهر برؤية الهلال أو إكمال العدة» | رؤية الهلال |
| صيام | fatwa 22785 «متى وكيف يكون تبييت نية الصوم؟» | النية |
| صيام | fatwa 11959 «هل يجوز تناول السحور مع أذان الفجر؟» | السحور |
| صيام | fatwa 12006 «حكم صيام من سمع أذان الفجر واستمر في الأكل» | الإمساك |
| صيام | fatwa 12263 «هل الغيبة تفطر الصائم؟» | إذا شاتمك أحد |
| صيام | fatwa 22805 «حكم الإفطار على غير التمر أو الماء» | الإفطار |

**How each quote is cut:**
- From a start anchor to an end anchor, each found exactly once in its page.
- Within one paragraph, and mostly whole sentences. Five quotes end or start at a clause rather than a full stop:
  - hajj عرفة, العقبة and منى (منى begins «فدل ذلك…»);
  - umrah الحلق and «ماذا بعد؟».
- Only markup is removed: tags, and the footnote markers such as «[5]» that point to hadith references at the page
  foot.

**What the build refuses:**
- Passages holding Quran: the site marks it with `aaya` spans. So the tawaf passage with «ربنا آتنا…» and the Safa
  passage with al-Baqarah 158 are avoided.
- Passages holding the site's private-use glyphs: `arabisque` spans, e.g. «رضي الله عنهم» drawn in the site's font.

**Checks on every page:**
- Its own title and canonical URL are recorded and checked, because a fatwa id without its slug opens a different
  fatwa.
- Its text hash is pinned, so a page that changes stops the build until it is read again.

*First proposal (17 Dec, superseded): the books below, quoted with page numbers.*

The prayer guide's instructions are short interface copy that describe positions. Hajj, Umrah and fasting steps are
rulings (what to do, in what order, what invalidates it), so here **the instruction is the source's own words,
quoted verbatim, with a page reference**, never our copy. Only the step *titles* (the rite's name, e.g. «السعي») and
UI chrome are interface strings.

| Tab | Source | Publisher / host | Licence on record |
|---|---|---|---|
| حج, عمرة | عبد العزيز بن باز، «التحقيق والإيضاح لكثير من مسائل الحج والعمرة والزيارة على ضوء الكتاب والسنة» | binbaz.org.sa (official site); also رسالة الحرمين, risala.prh.gov.sa/ar/content/114 (Arabic + 27 translations) | binbaz.org.sa footer: «جميع الحقوق محفوظة والنقل متاح لكل مسلم بشرط ذكر المصدر». Informal; written confirmation from the Ibn Baz Foundation requested, not required (same footing as OpenDua's Arabic, ADR 0038). risala.prh.gov.sa: no reuse statement found → not used as the text source, only as a mirror. |
| صيام | عبد العزيز بن باز، «رسالتان موجزتان في الزكاة والصيام» (the fasting treatise) | binbaz.org.sa/books; risala.prh.gov.sa/content/174 | Same footer as above. |

Why these: one named author for all three tabs, Sunni mainstream, widely distributed free by Saudi religious
authorities, step-ordered, no madhhab labels (matches ADR 0101 §4), and the official site permits copying with
attribution. Each step shows «المصدر: ابن باز، التحقيق والإيضاح، ص N».

**Where the book records a difference** (e.g. the three kinds of Hajj: tamattu', qiran, ifrad), the guide shows the
book's own passage and does not choose. The step lists below follow tamattu' only if the book presents it as the
default it explains first; otherwise the developer chooses which kind the steps walk through.

**English:** the books' English translations exist on risala.prh.gov.sa but no reuse statement was found there. Proposal:
English UI shows the Arabic quote plus an English step title and a note «Arabic source text», until a licensed
translation is confirmed. **Open for the developer.**

**Alternatives considered:**
- IslamHouse (many Hajj guides): no terms page found (`/about` 404). Not used without permission.
- binothaimeen.net (Ibn Uthaymeen's «مناسك الحج والعمرة»): no reuse statement found.
- Saudi Ministry of Hajj (haj.gov.sa) PDF guides: no licence found.
- Writing our own step copy restating the hadith of Jabir (Muslim 1218), as ADR 0101 did for positions: rejected,
  because the steps are rulings (non-negotiable 6). Hadith links may still be added per step later, checked against the
  app's collection, as in ADR 0101 §9.

`docs/content-plan.md` gets one row for the Ibn Baz books (added in this change).

## 3. Step outlines (titles are rite names; order and bodies from the source, to be confirmed against it)

These outlines are the frames' working titles, not content. When the book is transcribed, the steps follow the book's
own order and the developer approves the list.

**عمرة** (6): الإحرام من الميقات (+ Hisn 233) · الطواف (+ 234, 235) · ركعتا الطواف · السعي بين الصفا والمروة (+ 236) ·
الحلق أو التقصير · ماذا بعد؟ (the book's note that the Umrah is complete).

**حج** (11): الإحرام يوم التروية (+ 233) · المبيت بمنى · الوقوف بعرفة (+ 237) · المبيت بمزدلفة (+ 238) · رمي جمرة
العقبة (+ 239) · الهدي · الحلق أو التقصير · طواف الإفاضة (+ 234, 235) · السعي (+ 236) · أيام التشريق ورمي الجمرات
(+ 239) · طواف الوداع.

**صيام** (6): رؤية الهلال (+ 175) · النية · السحور · الإمساك وما يُفطّر · إذا شاتمك أحد (+ 186) · الإفطار (+ 176,
177, 184).

## 4. Images

- The prayer guide's drawings are the developer's own (ADR 0101 §7). The new tabs need new drawings for the people and
  places (ihram garments, tawaf, sa'y, Arafah, jamarat, iftar).
- **Proposal:** the developer draws them in the same style; until then the sketch slot is hidden (`sketch: null`,
  already supported) rather than filled with generated figures. The frames show the slot as a dashed «رسم المطوّر»
  placeholder so its place is reviewed.
- Hosted like today: R2 `guide/v2/<id>.webp` (a new folder, since `v1` is immutable), downloaded on first open,
  offline after.

## 5. i18n

- New keys: `worshipGuide.titles.*`, `worshipGuide.names.*`, `worshipGuide.<tab>.steps.<id>.title`, `worshipGuide.source` («المصدر: {{book}}، ص {{page}}»),
  `worshipGuide.books.{tahqiq,risalatan}`, `worshipGuide.arabicSourceNote`, `menu.{hajjGuide,umrahGuide,siyamGuide}.{title,subtitle}`. `prayerGuide.*` and `menu.prayerGuide` stay.
- The quoted source text is content, not i18n: it lives in generated `data/sourceTexts.ts` (Arabic, byte for byte
  from the transcription, page number), with a checksum test like the أحكام pack's.
- All strings in `ar.json` and `en.json`; no hard-coded text.

## 6. Build steps

1. ~~Tabbed screen~~ (step 1 brief, built then replaced by step 3).
2. Step data, `WorshipStepPanel`, `WorshipSourceQuote`, `WorshipSaySection` (step 2 brief). Done.
3. Separate screens: prayer guide back to `main`, `/worship-guide/[guide]`, three Menu rows (step 3 brief).
4. Transcribe the approved passages into `tools/worship-guide/source/*.json` (developer reviews), and scripts that
   write `data/sourceTexts.ts` and `data/texts.ts` (Hisn entries) byte for byte; tests for both. Waits for the
   developer's OK to download the OpenDua catalogue v0.0.4 and the two books.
5. Gates `npm run lint && npx tsc --noEmit && npm test`; emulator review against the frames.

OTA only: no package, no native change.

## 7. Fuller guides (26 Dec 2026, ADR 0157)

**Sources looked at:**

| Source | What it has | Status |
|---|---|---|
| binbaz.org.sa articles 196 and 180, مجموع الفتاوى 16–17 | The full Umrah and Hajj articles, several hundred fatwas, typed text | **Used** (footer allows copying with the source named) |
| رسالة الحرمين 209: Ibn Baz, «التحقيق والإيضاح» | The whole book as typed text (about 13,000 words), also in English | Permission needed. Solves the 19 Dec PDF problem |
| رسالة الحرمين 65: «الحج خطوة بخطوة» | 35 illustrated pages: miqat map, tawaf and sa'y diagrams | Permission needed |
| رسالة الحرمين 780 and 779: «صفة العمرة», «صفة الحج» | The Presidency's own booklets (37 and 54 pages) | Permission needed |
| رسالة الحرمين 265: Ibn Uthaymeen, «المنهج لمريد العمرة والحج» | About 12,000 words, typed text | Permission needed |
| ebook.moia.gov.sa | The Ministry of Islamic Affairs' library | Not checked: refused the connection |

**Built:** passages and questions by script (`tools/worship-guide/`), step and topic lists (`data/steps.ts`,
`data/topics.ts`), the UI by `worship-guides-step5-brief.md`.

**To add a question:** add it to `questions.py`, its page to `question_pages.json`, a title in both locale files (the
Arabic one is the page's own title), and its id to a step or topic; then run `build_sources.py`.
