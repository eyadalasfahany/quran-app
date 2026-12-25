# 0155 — A second quiz bank («تحدي الإيمان») and a run in one category

Date: 2026-12-25 · Status: **accepted** (developer, 25 Dec 2026; the frames `QuizHome`, `QuizCategorySheet` and `QuizSources` approved the same day). Amends ADR 0140 (quiz) and ADR 0152 (rooms).

## Context

The developer asked for more questions than Dorar's, easier and middling ones, in the solo quiz and in the rooms, and for a way to play one category instead of all of them. They chose «تحدي الإيمان» (`ramyelshabory/islamic-quiz-game`).

What we know about it, recorded as it is:

- The repository has **no licence**, and nobody was asked. The developer accepted that («we can take from them the questions, it's fine»). Same terms as ADR 0140: credited, and withdrawn if the author objects.
- Its history shows that an AI wrote or rewrote parts of the later versions. Where the rest came from can't be verified, and it gives no source per question. The developer accepted that too, if the answers are right.
- Its newest version rewrote the wrong options of 695 questions, and some of them became true. So we pin the version before that.
- The right answer is the first option in 1,747 of 1,748 rows, and the longest one in about half.

## Decision

1. **Pinned and verified.** Commit `9ab3cfc1`, by SHA-256, downloaded into the source cache and never committed. `quiz:import` now imports both banks, each on its own.
2. **Its own resource and pack**, beside Dorar's, so either can be withdrawn alone. App versions before this one read the first pack only, so they keep working.
3. **Reviewed, not trusted.** Claude read every question with its right answer on 25 Dec 2026 and left out 236, listed by id and reason in `apps/api/database/data/quiz/iman-excluded.json`: wrong, more than one right option, a matter scholars differ on stated as settled, weak reports, unclear wording, questions that contain their own answer, and marital topics unsuited to a group game. Another 42 repeat an earlier question. **1,470 remain.** This is a reading by an AI, not by a scholar; mistakes can remain, and every question can be reported. To drop one, add its id to the file; the next deploy re-imports.
4. **Options are shuffled at import** by a hash of the question's id: mixed, and the same on every import. Texts are kept byte for byte. A question has four options here and three in Dorar's, so the answer position is 0 to 3.
5. **Categories join by slug.** Six are shared with Dorar's; five are new: القرآن وعلومه, قصص الأنبياء, فقه العبادات, أعلام المسلمين, الآداب والأخلاق. Fifteen in all, in the app and in the rooms.
6. **The credit is the question's own bank**, read from its key (`iman/…`).
7. **One category at a time.** The run card has «القسم», which opens the choice. Each category keeps its own run, and so does «كل الأقسام», so switching loses nothing. The choice and the runs are local (`quiz.category`, `quiz.climbs`).
8. **Medals do not change.** Their categories and targets are still counted from Dorar's questions, so nobody's medals or level move. A right answer from either bank counts towards them.

## Consequences

- 2,470 questions in the solo quiz and the rooms.
- An app version before this one shows «الدرر السنية» under a room question from the new bank, until it updates.
- «كل أسئلة الحديث» and its like are earned at Dorar's count, which is now less than all the questions of that category.
