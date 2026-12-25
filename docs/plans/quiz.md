# Quiz: 1,000 questions, medals and a knowledge level («اختبر معلوماتك»)

Date: 23 Dec 2026 · Status: **accepted; step Z2 done** · Branch: `feature/quiz` from `main` · ADR: `docs/adr/0140-quiz.md` (accepted)
Builds on: `docs/plans/rewards.md`, `docs/plans/progress-dashboard.md`

The developer asked (23 Dec 2026) for about 1,000 multiple-choice Islamic questions in many categories, badges for
consecutive right answers, a level built from bronze, silver, gold and platinum badges and shown on the dashboard, and a
screen that lists all the questions.

## 1. Decisions

**Decided (developer, 23 Dec 2026):**

1. **Difficulty climbs with the question number.** Question 1 is the easiest and each later one is as hard or harder, so nobody
   starts on a hard question.
2. **It is built on the streak.** One wrong answer ends the climb, and the next starts from the beginning.
3. **Questions and answers are taken exactly as they are** from the bank in §2.0, with **no content review**. Nothing is reworded and
   nothing is generated, so non-negotiable 6 needs no exception.
4. Work happens on a branch from `main`.

5. **Released without waiting for Dorar's permission**; the developer accepts the risk. Sending the letter is still advised.
6. **A climb has no end:** easy 1–10, medium 11–25, hard from 26.
7. **One mixed climb** with every category; no climb per category.
8. **The knowledge level counts quiz medals only.**
9. **The question list lives in the database, not in the code.** `quiz:import` picks the 1,000 from the pinned source and saves them in
   MySQL. Once it exists (Z4), `selection.json` and `tools/quiz/pick_questions.py` are deleted.
10. **«إجاباتي السابقة»:** each person sees every question they answered, their answer, the right one and the date, with search and filters.
    It stays on the phone (ADR 0027).
11. **«لماذا هذه الإجابة؟»** under an answered question, when there is a source for it (§3.0).
12. **Credit:** every answered question ends with «هذا السؤال وإجابته من الدرر السنية», the name underlined and opening `https://dorar.net`. There is
    no separate link to the question's own page. Dorar is also a row on the sources screen (`SourcesScreen`, frame `QuizSources`).
13. **The level is the first card of «لوحتي»**, above today's reading.
14. **iPad and landscape phones are drawn and tested**, not left to stretch (§4.0).
15. **Reuse first, sheets above all** (§4.0).

## 2. Where the questions come from

### 2.0 Best lead: Dorar's «المعلمة» (5,820 questions), with written permission

[rn0x/IslamicQuizAPI](https://github.com/rn0x/IslamicQuizAPI) (found by the developer, 23 Dec 2026) is a copy of the quiz
bank of **الدرر السنية**, [«المعلمة»](https://dorar.net/m3lama): its files carry the المعلمة logo and a credit image reading
«إنتاج الدرر السنية» with three charitable partners. So:

- **The repo's MIT licence does not settle it.** Nothing in it shows that Dorar let its author relicense the questions.
- Dorar's terms, already recorded in the content plan, forbid bulk import and offline packs without separate written permission.
- **Decided:** ship without waiting (§1.5, ADR 0140). The letter is in the appendix.

What is in it, measured from the files:

| Category | Questions | | Fit for Taybah |
|---|---|---|---|
| التفسير | 2,400 | 40 surahs or groups, 60 each | Good at level 1; levels 2–3 are often grammar and rhetoric |
| الفقه | 1,020 | 17 topics | Needs the most care (below) |
| العقيدة | 780 | 13 topics | Specialist at levels 2–3 |
| اللغة العربية | 780 | 13 topics | Outside the request; leave out |
| الحديث | 420 | 7 tests | Good, but see the wording problem below |
| التاريخ | 420 | 7 eras, Seerah included | Good |

- **Structure is clean:** three levels of 1,940 each, exactly three options and one right answer everywhere. Only 1 duplicate,
  6 rows with a repeated option and 1 with an empty field. 5,636 link to a Dorar page, but 367 links are malformed and
  303 point only to a results page.
- **Known and accepted by taking it as it is:** some answers follow one scholarly view. For example, «حُكم العُمرة» accepts only
  «واجبة», while the Hanafis and Malikis hold it is a sunnah. A reader can report any question.

### 2.1 Other ready-made banks: none can be shipped as it is

Checked 23 Dec 2026.

| Bank | Size | Finding |
|---|---|---|
| [ArabicMMLU](https://huggingface.co/datasets/MBZUAI/ArabicMMLU), Islamic Studies | School exam MCQs | CC BY-NC 4.0, so usable with credit while the app is free. Has no source per question. Best outside pool for **ideas**. |
| [QIAS 2025](https://sites.google.com/view/qias2025) | Large, expert-validated MCQs | «All rights reserved», no dataset licence. **Worth an email.** |
| [PalmX 2025, Islamic](https://huggingface.co/datasets/UBC-NLP/palmx_2025_subtask2_islamic) | MCQs | Access is gated; terms not seen. **Worth an email.** |
| [islamic-QCM](https://huggingface.co/datasets/TarnishedNathe/islamic-QCM) | 900 Arabic MCQs | No licence, and quality problems: one of the first 14 rows says Usama ibn Zayd was "martyred". Not used. |
| [MirathQA](https://data.mendeley.com/datasets/7jhycpbdpw/4) | Inheritance MCQs | CC BY 4.0, but inheritance calculation is too specialised. Not used. |
| [English JSON gist](https://gist.github.com/Muhammed-Rahif/aa3c2d77e2bc218e2a1b8658f8a6633d) | English | No licence seen. Not used. |
| [QuranicBenchmarking survey](https://github.com/llm-lab-org/QuranicBenchmarking/blob/main/datasets.md) (found by the developer) | A list of datasets, not a bank | Mostly passages for testing AI, not quiz questions. Its MCQ sets are private (FiqhQA, Aljaji), inheritance (QIAS) or Maliki fiqh (MizanQA, about 1,700). It says itself that licences are "almost entirely absent". Nothing to use. |
| [تحدي الإيمان](https://github.com/ramyelshabory/islamic-quiz-game) (25 Dec 2026) | 1,748 Arabic MCQs | No licence. **Used since ADR 0155**, by the developer's decision, after a review that left out 236. |
| [islamic-question-bank](https://github.com/ebrahim-youssef/islamic-question-bank) (25 Dec 2026) | Arabic | No licence, and wrong answers in the sample read. Not used. |
| Q&A books and quiz apps | Many | Rights unclear. Some search results are from Shia libraries, which the project excludes. Not used. |

### 2.2 The 1,000, by category

Arabic language is left out, which leaves 5,040 questions. The bank's own topics give ten categories:

| # | Category | Available | Target |
|---|---|---|---|
| 1 | التفسير | 2,400 | 250 |
| 2 | الحديث | 420 | 130 |
| 3 | أركان الإيمان | 360 | 110 |
| 4 | التوحيد والسنة | 420 | 90 |
| 5 | الطهارة والصلاة | 120 | 70 |
| 6 | الزكاة والصيام والحج | 180 | 100 |
| 7 | فقه الأسرة | 300 | 50 |
| 8 | المعاملات والآداب | 420 | 50 |
| 9 | السيرة والخلفاء الراشدون | 120 | 70 |
| 10 | التاريخ الإسلامي | 300 | 80 |
| | **Total** | **5,040** | **1,000** |

Difficulty uses the bank's own three levels, about 400 easy, 400 medium and 200 hard.

### 2.2a English questions (searched 23 Dec 2026)

No free English bank covers all ten categories. What was found:

| Source | What it has | Licence | Use |
|---|---|---|---|
| [saadixl/Amol-Content](https://github.com/saadixl/Amol-Content) | 519 English Seerah questions (4 options), 234 from the book's facts and 285 written by the author | None stated | Needs the author's permission. Seerah only |
| [darian7b7/majlis](https://github.com/darian7b7/majlis) | A generator: surah facts, verses, 47 hadith from al-Bukhari and Muslim. Wrong options are real values, never invented | Code MIT; each text keeps its own | The method is worth copying. Its English verse questions use a Quran translation, which ADR 0014 rules out |
| [mdjunayet10/IslamQUIZ](https://github.com/mdjunayet10/IslamQUIZ) | About 30 aqeedah questions | MIT | Too few, and it labels groups in its wrong answers. Not used |
| [IslamicMMLU](https://arxiv.org/abs/2603.23750) | 10,013 questions for testing AI models | Seems to be leaderboard only | Not used |

**Option to decide:** build an English set in code from Taybah's own data (surah names, order, ayah counts, Makki or Madani, and hadith whose English
the app already ships). No sentence would be written by AI: templates are fixed and approved once, and every answer comes from the data.

### 2.3 Import: as it is

`php artisan quiz:import --download` reads the pinned file, picks the 1,000 by fixed rules (from each category's topics in turn, 40% easy, 40% medium,
20% hard) and writes them to MySQL, byte for byte. In the whole bank it skips 8 rows that cannot work: 6 with a repeated option, 1 duplicate and 1 with an
empty option. No list and no question text is in the repository. Every question shows the same credit, linked to dorar.net.

**If Dorar objects,** the fallback is our own bank: templates over data already in the repo (surah facts, 5,747 short word
meanings, 211 Seerah events) and questions on hadith explanations. That needs the drafting decision reopened.

## 3. The game

- **A climb («رحلة»)** starts at question 1. Questions get harder as the number rises; the screen shows the number and the best so far.
- **A wrong answer ends the climb:** the app shows the right answer and its source, then «ابدأ من جديد». The next climb uses
  questions not seen yet, then the ones answered wrongly longest ago, so it is not the same list again.
- Closing the app keeps the climb where it was. Closing after seeing a question does not swap it for another.
- After each answer: right or wrong at once, with the right answer and Dorar's credit, with a link when there is one.
- No timer, no leaderboard, no payment, no prizes. A wrong answer is a chance to learn, never a reproach.
- «أبلغ عن خطأ في السؤال» on every question, through the existing suggestions form with the question's id filled in.
- **All-questions screen:** search, category chips, and a status filter (new, right, to review). The answer stays hidden until
  the question has been answered. Tapping a row opens it as a question: that
  counts toward the total and category medals, never the climb. Category filters live here, since the climb is mixed.

### 3.0 «لماذا هذه الإجابة؟»

The bank has **no explanations**, and writing them with AI is not allowed (non-negotiable 6). So the section shows only what has a real source, and
each part is hidden when a question lacks it:

| Part | Where it comes from | How many of the 1,000 |
|---|---|---|
| The ayah and its tafsir, inside Taybah | The ayah quoted in the question, found by code in the Tanzil text | At least 177 match one surah only |
| A written explanation | A nullable `explanation` with its source, letter for letter. Empty until Dorar or a named book gives the text | 0 today |

### 3.1 Medals (60)

They join the existing badge catalog, detail sheet and celebration; the celebration waits for the end of the climb.

| Family | Bronze | Silver | Gold | Platinum | Count |
|---|---|---|---|---|---|
| Right answers in a row | 3, 5 | 10, 20 | 30, 50 | 75, 100 | 8 |
| Right answers in total | 10, 50 | 100, 250 | 400, 600 | 800, 1,000 | 8 |
| Climbs that reached the hard questions | 1 | 5 | 20 | 50 | 4 |
| Each category answered right (× 10) | 25% | 50% | 75% | 100% | 40 |
| **Total** | 15 | 15 | 15 | 15 | **60** |

**What counts:** the run is the climb: it continues across days, and one wrong answer ends it; the best is kept. "Total" and "category" count
distinct questions, so repeating one gains nothing. A question already answered opens with its answer in the all-questions list and cannot be answered
again there. "Reached the hard questions" means 25 right answers in one climb. A medal is never taken back, even if a question is later withdrawn.

**Sculpture:** the astrolabe (`explore`), already hosted in the four tiers and used by no other badge. The 60 medals are listed only when the pack is installed.

### 3.2 Knowledge level («مستوى المعرفة»)

A medal weighs 1, 2, 3 or 4 (bronze to platinum), so all 60 give 150. The app shows medals and "what's left", not points.

| Level | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| Weight needed | 0 | 3 | 8 | 15 | 25 | 40 | 60 | 85 | 115 | 150 |

- Levels have **numbers, not titles** such as «عالم» or «حافظ», which would claim a real rank.
- The level never drops. It is computed from the medals, never stored.
- **On «لوحتي»** (`MyQuranDashboard`): one card with the level, a progress bar, the four medal counts, and «ابدأ».

## 4. Technical design

### 4.0 Layout and reuse

**Layout** follows the window, never the device (`useWindowClass`, `useIsShortWindow`, ADR 0036, 0051):

| Window | Question and answer | Quiz home | «لوحتي» |
|---|---|---|---|
| Phone, portrait iPad mini | One column | One column | One column |
| iPad (expanded) | One column, 960 pt at most; the page scrolls and the buttons scroll with it | One column, scrolls | **One column**, the level first, scrolls, tab rail |
| Landscape phone (under 480 pt high) | Two columns, so all three options and the button show without scrolling | Two columns, the run first | One column, the level first, tab rail |

**No two-column layout on an iPad** (developer, 23 Dec 2026). `MyQuranDashboard` loses its existing two-column branch.

The list «إجاباتي السابقة» uses the same column as the quiz: 960 pt at most (`ContentColumn` gets a max-width prop).

**Reuse** what exists. A missing prop is added to the shared component; nothing is copied:

| Need | Component |
|---|---|
| The question sheet | `ModalSheet` (ADR 0139): half, drags to full, full at once on a landscape phone, a 560 pt centred card on an iPad |
| A medal's sheet, medal, tier dots, nearest medals, celebration | The rewards feature's own (`BadgeDetailSheet`, `BadgeMedal`, `BadgeTierDots`, `NearestBadgeRow`, `CelebrationGate`) |
| Cards, lists, rows, headings, buttons, bars, the level ring | `V2Card`, `V2ListGroup`, `V2ListRow`, `V2GroupTitle`, `V2PillButton`, `V2ProgressBar`, `V2Ring` |
| Search, filters, empty and offline states | `SearchField`, `Chip`, `EmptyState` |
| Column width | `ContentColumn` |
| Report a mistake | The suggestions sheet (ADR 0066) |
| The ayah and its tafsir | The reader's existing route |

New, because nothing does the job: the answer option (`QuizOption`), the right/wrong header, the level card (shared by the quiz home and «لوحتي») and
the credit sentence. Each has its own file and tests, with iPad, landscape and RTL cases.

**Language:** the questions are Arabic only, because the bank is. In the English app the interface is English and the questions stay in Arabic, right to left.

- **Delivery:** a new content pack group `quiz`, on the prayer-fiqh pattern (ADR 0111): pinned source → MySQL → pack → `content.db`.
  It installs by itself and works offline. A wrong question can be fixed without an app release.
- **`content.db`:** `quiz_categories`, `quiz_questions` (permanent `question_key`, category, difficulty, text, `verse_key`, explanation) and `quiz_options`.
- **`user.db`:** one additive migration, `quiz_answers` (`id`, `question_key`, `category`, `climb_id`, `chosen`, `correct`, `answered_at`,
  `date`). Runs, totals, medals and the level are computed from it, so they cannot disagree. The current climb is one MMKV value. Local only (ADR 0027), and
  cleared with personal data.
- **Badge engine:** rule kinds `quiz-run`, `quiz-total`, `quiz-climb` and `quiz-category`, and one family for each.
- **App:** `features/quiz/` and `app/quiz/`, opened from «لوحتي» and the menu. Reuses `V2Card`, `V2ProgressBar`, `V2ListRow`,
  `SearchField`, `Chip`, `EmptyState` and `BadgeMedal`. New component: the answer option.
- **Accessibility:** right and wrong shown by icon and words as well as colour, and spoken by VoiceOver.
- **Admin totals (ADR 0137):** quiz medals would enter the daily badge counts. Reporting only counts by tier keeps the
  current privacy text true; adding any quiz-specific number needs a new decision.
- **Release:** no new library or native change expected, so an EAS Update. The API and pack ship first.

## 5. Steps

- [x] (23 Dec 2026) **Z0. Direction** (§1). ADR 0140 accepted.
- [ ] **Z1. Letter to Dorar** (appendix), sent by the developer. Nothing waits for it.
- [x] (23 Dec 2026) **Z2. Pick the 1,000** by code (§2.3).
- [x] (23 Dec 2026, approved by the developer) **Z3. Frames** (ADR 0087), drawn from the v2 parts: `QuizHome`, `QuizQuestion`, `QuizAnswerRight`,
  `QuizAnswerWrong`, `QuizAnswers`, `QuizAnswersEmpty`, `QuizAnswerDetail`, `QuizQuestions` (removed 23 Dec 2026, ADR 0140 §15), `QuizUnavailable`, `MyQuranV2Quiz`, `QuizSources`, and the iPad and landscape frames; dark and English
  for the main ones.
- [x] (23 Dec 2026; 177 questions linked to their ayah) **Z4. API:** tables, `quiz:check`, `quiz:import`, pack, contract update, Pest tests.
- [x] **Z5. App data:** pack import, `quiz_answers`, the question picker, climbs and level as pure functions. Tests: a climb across
  midnight and a restart, repeated questions, withdrawn questions, clearing data.
- [x] **Z6. Medals:** rules, 60 catalog entries, names, sculptures.
- [x] **Z7. Screens:** the quiz, then all questions, then the level card and menu entry.
- [x] (23 Dec 2026; 1.0.5 and 1.0.8 by OTA) **Z8. Code review and release.**

## Appendix: letter to Dorar (draft, for the developer to send through [dorar.net/feedback](https://dorar.net/feedback))

> السلام عليكم ورحمة الله وبركاته
>
> الإخوة الكرام في مؤسسة الدرر السنية، حفظكم الله
>
> أعمل على تطبيق «طيبة»، وهو تطبيق مجاني للقرآن الكريم، بلا إعلانات ولا اشتراكات ولا تبرعات. ونرغب في إضافة قسم «اختبر معلوماتك»، ووجدنا أن أسئلة «المعلمة» لديكم من أنفع ما أُعد في هذا الباب.
>
> نستأذنكم كتابةً في:
>
> ١. استعمال أسئلة «المعلمة» وإجاباتها داخل التطبيق.
> ٢. حفظها على أجهزة المستخدمين لتعمل دون اتصال بالإنترنت.
> ٣. اختيار بعض الأسئلة دون بعض، من غير تغيير في نصوصها، وأن نرجع إليكم إن رأينا حاجة إلى تعديل.
> ٤. ترجمتها إلى الإنجليزية لاحقًا، إن أذنتم.
> ٥. عرض توضيح مختصر لكل إجابة من موسوعاتكم بنصه، إن أمكن تزويدنا به.
>
> ونلتزم بذكر الدرر السنية مصدرًا مع كل سؤال، ورابط صفحته في موقعكم، وبحذف المحتوى متى طلبتم.
>
> وللعلم، توجد نسخة من هذه الأسئلة منشورة على GitHub باسم IslamicQuizAPI برخصة MIT، فهل نُشرت بإذنكم؟ وإن أذنتم لنا، فهل يمكن تزويدنا بنسخة محدثة منكم؟
>
> وجزاكم الله خيرًا
