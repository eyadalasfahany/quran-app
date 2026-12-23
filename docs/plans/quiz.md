# Quiz: 1,000 questions, medals and a knowledge level («اختبر معلوماتك»)

Date: 23 Dec 2026 · Status: **direction set by the developer, nothing built** · Branch: `feature/quiz` from `main` · ADR to write once §1 is answered: 0140 (amends ADR 0135 §6)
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

**Open:**

| # | Question | Recommendation |
|---|---|---|
| Q1 | Ship Dorar's questions before they reply? The content plan forbids it without written permission. | Build now, send the letter now, release after a yes. |
| Q2 | How long is a climb? | No end: easy 1–10, medium 11–25, hard from 26. |
| Q3 | One mixed climb, or one per category? | Both. |
| Q4 | What feeds the knowledge level? ADR 0135 §6 rules out levels for worship. | Quiz medals only. |

## 2. Where the questions come from

### 2.0 Best lead: Dorar's «المعلمة» (5,820 questions), with written permission

[rn0x/IslamicQuizAPI](https://github.com/rn0x/IslamicQuizAPI) (found by the developer, 23 Dec 2026) is a copy of the quiz
bank of **الدرر السنية**, [«المعلمة»](https://dorar.net/m3lama): its files carry the المعلمة logo and a credit image reading
«إنتاج الدرر السنية» with three charitable partners. So:

- **The repo's MIT licence does not settle it.** Nothing in it shows that Dorar let its author relicense the questions.
- Dorar's terms, already recorded in the content plan, forbid bulk import and offline packs without separate written permission.
- **So we ask Dorar, and ship none of it before a written yes.** Taybah already has an approved Dorar API token, so this is an
  existing contact. The letter is in the appendix. If they agree, ask for their own current export, not this 2024 copy.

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
  «واجبة», while the Hanafis and Malikis hold it is a sunnah. Each question links to its Dorar page, and a reader can report it.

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

### 2.3 Import: as it is

Code picks the 1,000, spread evenly over each category's topics and levels. It skips only rows that cannot work in the app: an empty
field, a repeated option, an exact duplicate, or no usable link to its page. Text is stored byte for byte. A question
found wrong after release is withdrawn by a pack update.

**If Dorar says no,** the fallback is our own bank: templates over data already in the repo (surah facts, 5,747 short word
meanings, 211 Seerah events) and questions on hadith explanations. That needs the drafting decision reopened.

## 3. The game

- **A climb («رحلة»)** starts at question 1. Questions get harder as the number rises; the screen shows the number and the best so far.
- **A wrong answer ends the climb:** the app shows the right answer and its source, then «ابدأ من جديد». The next climb uses
  questions not seen yet, then the ones answered wrongly longest ago, so it is not the same list again.
- Closing the app keeps the climb where it was. Closing after seeing a question does not swap it for another.
- After each answer: right or wrong at once, with the right answer and a link to its Dorar page.
- No timer, no leaderboard, no payment, no prizes. A wrong answer is a chance to learn, never a reproach.
- «أبلغ عن خطأ في السؤال» on every question, through the existing suggestions form with the question's id filled in.
- **All-questions screen:** search, category chips, and a status filter (new, right, to review). The answer stays hidden until
  the question has been answered. Tapping a row opens it as a question.

### 3.1 Medals (60)

They join the existing badge catalog, detail sheet and celebration; the celebration waits for the end of the climb.

| Family | Bronze | Silver | Gold | Platinum | Count |
|---|---|---|---|---|---|
| Right answers in a row | 3, 5 | 10, 20 | 30, 50 | 75, 100 | 8 |
| Right answers in total | 10, 50 | 100, 250 | 400, 600 | 800, 1,000 | 8 |
| Climbs that reached the hard questions | 1 | 5 | 20 | 50 | 4 |
| Each category answered right (× 10) | 25% | 50% | 75% | 100% | 40 |
| **Total** | 15 | 15 | 15 | 15 | **60** |

**What counts:** the run is the climb: it continues across days, and one wrong answer ends it; the best is kept. A question
counts once per climb, and not on the day its answer was already shown, so repeating an easy one gains nothing. "Total"
and "category" count distinct questions. A medal is never taken back, even if a question is later withdrawn.

### 3.2 Knowledge level («مستوى المعرفة»)

A medal weighs 1, 2, 3 or 4 (bronze to platinum), so all 60 give 150. The app shows medals and "what's left", not points.

| Level | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| Weight needed | 0 | 3 | 8 | 15 | 25 | 40 | 60 | 85 | 115 | 150 |

- Levels have **numbers, not titles** such as «عالم» or «حافظ», which would claim a real rank.
- The level never drops. It is computed from the medals, never stored.
- **On «لوحتي»** (`MyQuranDashboard`): one card with the level, a progress bar, the four medal counts, and «ابدأ».

## 4. Technical design

- **Delivery:** a new content pack group `quiz`, on the prayer-fiqh pattern (ADR 0111): JSON → MySQL → pack → `content.db`.
  It installs by itself and works offline. A wrong question can be fixed without an app release.
- **`content.db`:** `quiz_categories`, `quiz_questions` (permanent `question_key`, category, difficulty, text, explanation),
  `quiz_options`, `quiz_evidence` (source label and link).
- **`user.db`:** one additive migration, `quiz_answers` (`id`, `question_key`, `climb_id`, `correct`, `counts`, `answered_at`,
  `date`). Runs, totals, medals and the level are computed from it, so they cannot disagree. Local only (ADR 0027), and
  cleared with personal data.
- **Badge engine:** new rule kinds `quiz-run`, `quiz-total`, `quiz-climb` and `quiz-category`, and a `quiz` family. New
  sculptures (for example a lamp over an open book), made and approved like the others; no living beings.
- **App:** `features/quiz/` and `app/quiz/`, opened from «لوحتي» and the menu. Reuses `V2Card`, `V2ProgressBar`, `V2ListRow`,
  `SearchField`, `Chip`, `EmptyState` and `BadgeMedal`. New component: the answer option.
- **Accessibility:** right and wrong shown by icon and words as well as colour, and spoken by VoiceOver.
- **Admin totals (ADR 0137):** quiz medals would enter the daily badge counts. Reporting only counts by tier keeps the
  current privacy text true; adding any quiz-specific number needs a new decision.
- **Release:** no new library or native change expected, so an EAS Update. The API and pack ship first.

## 5. Steps

- [x] (23 Dec 2026) **Z0. Direction** (§1). Q1–Q4 still open; then ADR 0140 and the spec and content-plan updates.
- [ ] **Z1. Letter to Dorar** (appendix), sent by the developer.
- [ ] **Z2. Import data:** the broken-row check and the 1,000 picked by code, with counts per category and level.
- [ ] **Z3. Frames** (ADR 0087): `QuizHome`, `QuizQuestion`, `QuizAnswerRight`, `QuizAnswerWrong`, `QuizClimbEnd`,
  `QuizQuestions`, `QuizUnavailable`, the level card on `MyQuranV2`; dark and English. Approved before code.
- [ ] **Z4. API:** tables, `quiz:check`, `quiz:import`, pack, contract update, Pest tests.
- [ ] **Z5. App data:** pack import, `quiz_answers`, the question picker, climbs and level as pure functions. Tests: a climb across
  midnight and a restart, repeated questions, withdrawn questions, clearing data.
- [ ] **Z6. Medals:** rules, 60 catalog entries, names, sculptures.
- [ ] **Z7. Screens:** the quiz, then all questions, then the level card and menu entry.
- [ ] **Z8. Code review and release.**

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
>
> ونلتزم بذكر الدرر السنية مصدرًا مع كل سؤال، ورابط صفحته في موقعكم، وبحذف المحتوى متى طلبتم.
>
> وللعلم، توجد نسخة من هذه الأسئلة منشورة على GitHub باسم IslamicQuizAPI برخصة MIT، فهل نُشرت بإذنكم؟ وإن أذنتم لنا، فهل يمكن تزويدنا بنسخة محدثة منكم؟
>
> وجزاكم الله خيرًا
