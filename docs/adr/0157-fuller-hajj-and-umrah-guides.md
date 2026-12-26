# 0157 — Fuller Hajj and Umrah guides: whole passages, questions, «أحكام وأسئلة»

Date: 2026-12-26 · Status: **accepted** (developer, 26 Dec 2026: «plan and do all, then push main and ota»). Amends ADR
0126 (Worship guides). Plan: `docs/plans/worship-guides.md` §7.

## Context

The guides quoted about a third of two Ibn Baz articles, one short passage a step. The developer asked for as many
details as possible, from Saudi references, Ibn Baz first, and pointed to the booklets given out at the Haram.

Those booklets are on رسالة الحرمين (risala.prh.gov.sa), the library of the Presidency of Religious Affairs. Its terms
claim copyright over the site's texts and images (read as a search extract on 26 Dec 2026; the page itself redirected
in a loop), and state no permission to copy. Ibn Baz's own site allows copying when the source is named.

## Decision

1. **Source: binbaz.org.sa only**, on the footing ADR 0126 §3 already accepted. Nothing is copied from the Presidency's
   booklets, diagrams or translations until it gives written permission (letter:
   `docs/plans/worship-guides-permission-letter.md`).
2. **Fuller steps.** A step quotes several passages of its article, in the article's order. Where the article's text
   between two passages is left out, the app shows «…». Umrah gains two steps, «الاستعداد للإحرام» and «دخول المسجد
   الحرام» (8 steps); Hajj keeps its 11.
3. **Questions.** 76 fatwas of Ibn Baz (مجموع الفتاوى 16–17), each a row that opens to his answer and its source line.
   They sit under the step they belong to, or in a second part, «أحكام وأسئلة», by topic: قبل السفر, المواقيت, محظورات
   الإحرام, أحكام المرأة, الأطفال, زيارة المدينة. The fasting guide is unchanged.
4. **How they were chosen:** only answers that stand on their own under the page's title. Answers that depend on the
   asker's own case are left out. Cuts leave out only Quran text and the site's private-use glyphs (never shown here,
   ADR 0126), greetings and closing prayers, an introduction or repeated explanation, and words about the asker's case.
   The cuts are listed in `tools/worship-guide/questions.py`.
5. **Copied by code**, as in ADR 0126: `build_sources.py` cuts the text, and `question_pages.json` pins each page's
   path, title and text hash. A page that changes stops the build.
6. **English:** a short English heading for each question, interface copy that names the topic and never states the
   ruling; the answer stays Arabic, with the «Arabic source text» note.

## Consequences

- OTA: no package, no native change, everything bundled, works offline.
- The developer asked for the build and release in one go: the 76 answers and the frames `WorshipGuideUmrah` and
  `WorshipGuideRulings` have **not** been reviewed one by one by them, and no scholar has reviewed the selection. The
  frames keep «(بانتظار الموافقة)» until they are.
- These are one scholar's rulings, and some are disputed (e.g. women visiting the Prophet's ﷺ grave, stoning before
  midday). Each names its source; no madhhab label is added (ADR 0126 §4).
- Still open: the developer's drawings (tawaf, sa'y, miqats), and the Presidency's permission.
