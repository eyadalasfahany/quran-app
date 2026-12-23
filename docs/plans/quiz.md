# Quiz: 1,000 questions, medals and a knowledge level («اختبر معلوماتك»)

Date: 23 Dec 2026 · Status: **proposed, nothing built** · ADR to write once §1 is answered: 0140 (amends ADR 0135 §6)
Builds on: `docs/plans/rewards.md`, `docs/plans/progress-dashboard.md`

The developer asked (23 Dec 2026) for about 1,000 multiple-choice Islamic questions in many categories, badges for
consecutive right answers, a level built from bronze, silver, gold and platinum badges and shown on the dashboard, and a
screen that lists all the questions.

## 1. Decisions needed first

| # | Question | Recommendation |
|---|---|---|
| Q1 | **What feeds the level?** ADR 0135 §6 (accepted 22 Dec 2026) says no points or levels, because the badges there count worship. | A **knowledge level fed only by quiz medals**. Reading, Azkar and dhikr badges never move it. ADR 0140 records the exception. |
| Q2 | **Who writes the wording?** Non-negotiable 6 forbids generated religious content. | AI may **draft the question and options**; the right answer must rest on an exact quote from an approved source, checked by code, and a person approves every question. This is a new exception and needs your word. |
| Q3 | **Who reviews?** The project has no content reviewer. | You review categories 1–3 (facts read from data). A person with Sharia training reviews 4–10. |
| Q4 | **English?** | Arabic first. English follows category by category, reviewed separately; until then the English UI says the questions are in Arabic. |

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
- **It still needs review.** For example, «حُكم العُمرة» accepts only «واجبة», but the Hanafis and Malikis hold it is a
  sunnah: this breaks rule 1 in §2.4. Some hadith questions offer invented endings as wrong options: this breaks rule 2.
- Level 1 without Arabic language is **1,680 questions**: enough to choose 1,000 good ones.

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

### 2.2 Our own bank, from sources Taybah already has

This starts now and does not wait for Dorar. If Dorar agrees, its questions replace most of the drafted 610 in §2.3; if not,
the plan still reaches 1,000. Every question then has a source the reader can open. Measured in the repo:

| Source | What is there | Licence point |
|---|---|---|
| Tanzil metadata and text | 114 surahs, 6,236 ayahs | CC BY 3.0, verbatim, credit |
| «الميسر في غريب القرآن» | 11,364 meanings; 5,747 words with one short meaning (≤ 40 characters) | CC BY-NC-ND: show each meaning whole. Confirm with Itqan that quiz use is fine |
| Seerah (نور اليقين) | 211 events, all with a place; 167 with a stated year | CC BY-NC-SA; use only events and years marked stated and unflagged |
| HadeethEnc explanations | 2,673 distinct hadith explanations; 1,904 in al-Bukhari or Muslim | No changes to their text; credit |
| Prayer fiqh catalogue | 69 items | Our own reviewed text |
| [Ibn Baz's site](https://binbaz.org.sa) | Fasting, Hajj, Zakat, creed | Its footer allows copying with the source named; already used by the worship guides |
| Names of Allah | 99 | From al-Tirmidhi 3507. Its list is debated, so ask only what the text states |

### 2.3 The 1,000, by category

| # | Category | Count | How it is made |
|---|---|---|---|
| 1 | القرآن وسوره | 140 | Code templates: which surah, order, ayah count (in this mushaf) |
| 2 | معاني كلمات القرآن | 130 | Code templates: word in its ayah, real meanings as options |
| 3 | السيرة النبوية | 180 | About 120 templates (place, year, which came first); 60 drafted |
| 4 | الحديث الشريف | 140 | Drafted from al-Bukhari and Muslim explanations |
| 5 | الطهارة والصلاة | 80 | Drafted from the prayer catalogue |
| 6 | الصيام والزكاة والحج | 80 | Drafted from Ibn Baz |
| 7 | قصص الأنبياء في القرآن | 100 | Drafted; the evidence is an ayah |
| 8 | العقيدة وأسماء الله | 60 | Drafted from hadith and Ibn Baz |
| 9 | الصحابة وأمهات المؤمنين | 50 | Drafted from hadith and Seerah |
| 10 | الآداب والأذكار | 40 | Drafted from hadith and Hisn al-Muslim |
| | **Total** | **1,000** | about 390 by template, 610 drafted and reviewed |

Each category has easy, medium and hard questions, about 40/40/20.

### 2.4 Content rules

1. **One right answer, with its source.** No question on a point where the four madhhabs differ, and none on disputed dates
   or on surahs whose Makki/Madani status is disputed.
2. **Never write false scripture.** A wrong option is never an altered ayah or an invented hadith. So there is no
   "complete the ayah"; we ask "in which surah?" instead, and skip ayahs repeated in several surahs.
3. **Quran text is stored as a verse reference** and drawn from `content.db`, never typed into a question.
4. Hadith evidence is letter for letter from the app's collections, al-Bukhari and Muslim first.
5. Wrong options are respectful: no jokes about Allah, the prophets or the Companions.
6. Nothing ships until its status is `approved`, with the reviewer's name and date.

### 2.5 Production line

1. `quiz:build` creates template questions from the data. Drafted ones go in the same JSON files, one per category, in
   `apps/api/database/data/quiz/`.
2. `quiz:check` fails on: an evidence quote not found byte for byte in its source, a verse reference that doesn't exist, not
   three or four different options (Dorar's have three), a duplicate question, or a right answer that is too often the longest or in the same place.
3. Review in a new page in the admin panel: question, options, source beside it; **approve, fix or reject**.
4. `quiz:import` takes approved questions only and builds the pack.

Review is the real cost: at one to two minutes each, 1,000 questions take **about 17–33 hours of human time**.

## 3. The game

- **A round is 10 questions**, from one category or mixed, unseen questions first, then ones answered wrongly.
- After each answer: right or wrong at once, the right answer, the exact quote and its source, which opens in the app.
- No timer, no lives, no leaderboard, no payment, no prizes. A wrong answer is a chance to learn, never a reproach.
- «أبلغ عن خطأ في السؤال» on every question, through the existing suggestions form with the question's id filled in.
- **All-questions screen:** search, category chips, and a status filter (new, right, to review). The answer stays hidden until
  the question has been answered. Tapping a row opens it as a question.

### 3.1 Medals (60)

They join the existing badge catalog, detail sheet and celebration; the celebration waits for the end of the round.

| Family | Bronze | Silver | Gold | Platinum | Count |
|---|---|---|---|---|---|
| Right answers in a row | 3, 5 | 10, 20 | 30, 50 | 75, 100 | 8 |
| Right answers in total | 10, 50 | 100, 250 | 400, 600 | 800, 1,000 | 8 |
| Perfect rounds | 1 | 5 | 20 | 50 | 4 |
| Each category answered right (× 10) | 25% | 50% | 75% | 100% | 40 |
| **Total** | 15 | 15 | 15 | 15 | **60** |

**What counts:** a run continues across rounds and days, and one wrong answer ends it; the best run is kept. A question
counts once per run, and not on the day its answer was already shown, so repeating an easy one gains nothing. "Total"
and "category" count distinct questions. A medal is never taken back, even if a question is later withdrawn.

### 3.2 Knowledge level («مستوى المعرفة»)

A medal weighs 1, 2, 3 or 4 (bronze to platinum), so all 60 give 150. The app shows medals and "what's left", not points.

| Level | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| Weight needed | 0 | 3 | 8 | 15 | 25 | 40 | 60 | 85 | 115 | 150 |

- Levels have **numbers, not titles** such as «عالم» or «حافظ», which would claim a real rank.
- The level never drops. It is computed from the medals, never stored.
- **On «لوحتي»** (`MyQuranDashboard`): one card with the level, a progress bar, the four medal counts, and «ابدأ جولة».

## 4. Technical design

- **Delivery:** a new content pack group `quiz`, on the prayer-fiqh pattern (ADR 0111): JSON → MySQL → pack → `content.db`.
  It installs by itself and works offline. A wrong question can be fixed without an app release.
- **`content.db`:** `quiz_categories`, `quiz_questions` (permanent `question_key`, category, difficulty, text, explanation),
  `quiz_options`, `quiz_evidence` (kind, verse reference or hadith number or quote, source label).
- **`user.db`:** one additive migration, `quiz_answers` (`id`, `question_key`, `round_id`, `correct`, `counts`, `answered_at`,
  `date`). Runs, totals, medals and the level are computed from it, so they cannot disagree. Local only (ADR 0027), and
  cleared with personal data.
- **Badge engine:** new rule kinds `quiz-run`, `quiz-total`, `quiz-perfect` and `quiz-category`, and a `quiz` family. New
  sculptures (for example a lamp over an open book), made and approved like the others; no living beings.
- **App:** `features/quiz/` and `app/quiz/`, opened from «لوحتي» and the menu. Reuses `V2Card`, `V2ProgressBar`, `V2ListRow`,
  `SearchField`, `Chip`, `EmptyState` and `BadgeMedal`. New component: the answer option.
- **Accessibility:** right and wrong shown by icon and words as well as colour, and spoken by VoiceOver.
- **Admin totals (ADR 0137):** quiz medals would enter the daily badge counts. Reporting only counts by tier keeps the
  current privacy text true; adding any quiz-specific number needs a new decision.
- **Release:** no new library or native change expected, so an EAS Update. The API and pack ship first.

## 5. Steps

- [ ] **Z0. Decisions** (§1), then ADR 0140 and the spec and content-plan updates.
- [ ] **Z1. Permission letters**: **Dorar first** (appendix), then Itqan, QIAS and PalmX. Only the content that needs a
  reply waits for it. Drafting beyond the pilot waits up to 4 weeks for Dorar, because a yes removes most of that work.
- [ ] **Z2. Pilot: 100 questions**, 10 per category, through the whole production line. Measure the reject rate and minutes
  per question, then confirm or change §2.3. Built from our own sources only. **Stop here for your review.**
- [ ] **Z3. Frames** (ADR 0087): `QuizHome`, `QuizQuestion`, `QuizAnswerRight`, `QuizAnswerWrong`, `QuizRoundResult`,
  `QuizQuestions`, `QuizUnavailable`, the level card on `MyQuranV2`; dark and English. Approved before code.
- [ ] **Z4. API:** tables, `quiz:check`, `quiz:import`, pack, admin review page, contract update, Pest tests.
- [ ] **Z5. App data:** pack import, `quiz_answers`, the round picker, runs and level as pure functions. Tests: a run across
  midnight and a restart, repeated questions, withdrawn questions, clearing data.
- [ ] **Z6. Medals:** rules, 60 catalog entries, names, sculptures.
- [ ] **Z7. Screens:** the quiz, then all questions, then the level card and menu entry.
- [ ] **Z8. Content to 1,000**, in batches of about 100, in parallel with Z3–Z7.
- [ ] **Z9. Review and release.**

**Launch size:** the screens don't depend on the number. Launching at 300 reviewed questions and growing by pack updates
is safer than rushing 1,000. "Total" medals above the live count, and category medals until their category is complete, stay
hidden until they can be earned.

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
