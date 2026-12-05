# Fiqh RAG spike: rules

Throwaway spike for the fiqh assistant. **New agent: read `docs/plans/fiqh-agent-onboarding.md` first.** Plan and decisions: `docs/plans/fiqh-agent-notes.md`; history of every step: `docs/plans/fiqh-agent-buildlog.md`; lessons: `docs/plans/fiqh-agent-learning.md`.

## Never game a score (developer, 3 Dec 2026)

- **No workarounds to make a score or a test pass.** Never write a rule, prompt line, threshold, special case or data edit that exists to make one evaluation question, one passage or one test come out right.
- **Never edit a test, a label or the evaluation set to make the code pass.** Labels and expected pages change only when the developer confirms them.
- A score that drops is reported as it is, with its cause; it is not fixed by adjusting the measurement.

## Everything must work for any source and any passage

- Every change must work for every source we have or will add (OpenITI books, fatwas, PDFs turned into text, transcripts) and for every passage, not just the evaluation questions.
- Prompts, graders and rewriters are general: they never name a question, topic, book or ruling.
- Source conventions (e.g. «:» as a full stop, a statement mark) are measured from each source's own text by shared code at build time (`core/source_profile.py`), never set by hand or hard-coded for a case. Adding a source = one adapter that yields clean `Section`s; profile, chunking, sentence units and checks are shared (developer, 5 Dec 2026).
- **Sunni sources only, never Shia (developer, 5 Dec 2026: "don't ever add shia").** No Shia book, fatwa, author or madhhab, and no copy of a Sunni book digitised by a Shia library or collection (e.g. OpenITI `Shia…` versions): if a Sunni book has no other usable copy, it is left out. Applies to every batch, source and adapter.
- Settings tuned on the evaluation questions (e.g. `K`, `TOP_WINDOWS`) must be re-checked on new, held-out questions before they count.

## How to work

- Research the RAG community's best practice before building any technique; cite sources; then build to it.
- Measure every change against the developer's ground truth (`evalset.json` pages, `grader_labels.json` quotes).
- One class per file, shared code under `core/`, DRY; small steps, each reported with files, command, real output.
- Every step goes into the build log (what, method and its source, result, what was fixed); lessons into the learning log.
- The checklist in "Status and next steps" at the top of the build log: tick an item `[x]` with its date the moment it is finished (developer rule, 3 Dec 2026); never delete a ticked item; add new items as `[ ]`.
- API limits: NVIDIA free tier, 40 requests a minute. Every call through the shared limiter (35/min) and the disk cache; never two API-using scripts at once; every run prints its request count; one run, then report, and ask before running again while the developer is evaluating (full rule: root `CLAUDE.md`, notes §5).
- Source text is never altered; only markup is removed, and tests prove it.
- Nothing is committed by Claude; the developer commits.
