# Fiqh RAG spike: handoff prompt for a new session

Paste the block below into a new Claude Code session opened at the repo root (`/Applications/MAMP/htdocs/quran-app`).

---

We are continuing the fiqh RAG spike (a NotebookLM-style fiqh assistant: every madhhab's answer from our own books and fatwas, every quote exact and cited). Branch `spike/fiqh-rag`; code in `spikes/fiqh-rag/`; I commit, you don't.

**Read first, in this order:**
0. `docs/plans/fiqh-agent-onboarding.md`: everything a new agent needs (how the developer works, commands, code map, API gotchas, evaluation toolkit, sources and licences, lessons, open decisions).
1. `spikes/fiqh-rag/CLAUDE.md`: the spike's rules. Above all: never write anything (prompt line, rule, threshold, special case, label or test edit) to make an evaluation question or test pass; everything must work for any source and any passage; research the RAG community's best practice (with sources) before building any technique; one class per file under `core/`; tick finished checklist items `[x]` with their date.
2. The "Status and next steps" section at the top of `docs/plans/fiqh-agent-buildlog.md`: where things stand, the dated checklist, open questions. The rest of that file is the full history (what, method and its source, result, what was fixed).
3. `docs/plans/fiqh-agent-notes.md` (plan, decisions, experiments, risks) and `docs/plans/fiqh-agent-learning.md` (course lessons) as needed.

**How we work:** small steps; after each, report the files written, the command, the real output, and one thing to check. Every step goes into the build log the same day (and lessons into the learning log); keep the "Status and next steps" section current. Measure every change on the developer's ground truth: `evalset.json` (dev pages), `grader_labels.json` (64 quotes, PASS/FAIL), `heldout.json` (12 held-out questions; never tune on them). Report drops as they are. Heavy model runs go to the NVIDIA API through the spike's cache and limiter (35 requests a minute), never local models on the Mac. Keys stay in `spikes/fiqh-rag/.env` (never print them). Treat the source text as untouchable: only markup is removed, and tests prove it.

**Next, in order:**
1. ~~Record the held-out answers~~: done (3 Dec 2026; see the build log). Open from it: why the first held-out run differed from the cached reruns (107 vs 112 quotes), and the embedding cache resending batches that hold an already-refused text (9 wasted requests per run).
2. Held-out quote labels: have Opus subagents (set `model: opus` explicitly) label the windows the pipeline shows on the 12 held-out questions, under the developer's rubric (a quote passes if some part gives the ruling, the scholars' disagreement or the evidence for the question asked; an analogy that yields the answer counts; mentioning the words in another issue does not), checking their own quotations, as for `heldout.json`.
3. Grader improvements, researched first, measured on `eval_grader.py` (64 dev labels) and the held-out quote labels; target 100% right quotes kept and 100% wrong removed: contextual compression first (the grader keeps only the answering sentences of a window), then few-shot from the developer's notes (examples from some questions, measured on others), then voting. The grader stays off until it meets the target.
4. Incomplete quotes (the developer marked 11 of 64 «ناقص»): research sentence-window / parent-context, then fix.
5. Step 5e: the cited machine summary (approved: every sentence cites verified quotes and is checked; labelled «ملخص آلي من النصوص أدناه — قد يخطئ، والعبرة بالنصوص»).
6. Step 6: model choice (cheapest that keeps accuracy: small models, DeepSeek Flash, a reranker), then experiments, context test, report and ADR.

**Open questions for the developer:** g44 (flipped to PASS, no note), g17 (FAIL, but "we can have this as an answer": a possible future "related" level), g49 («الدبر is the الذكر I guess»).

Start with step 2. Before any API run: one run, then report; ask before running again while the developer is evaluating (e.g. in LangSmith).
