# ADR 0110 — Fiqh answer: the answer part of each quote is highlighted, and the summary comes last

| | |
|---|---|
| **Date** | 7 Dec 2026 |
| **Status** | Accepted (developer, 7 Dec 2026: "make the summary at the end of the answer not the start, remove that spinner from it and make it look like a step"; "the frames that you will create are approved by me so go to mobile app code") |
| **Builds on** | ADR 0106 (dev preview), ADR 0107 (production), ADR 0109 (chat) |
| **Measurements** | `docs/plans/fiqh-agent-buildlog.md`: «Model trimmer», «Reranker trimmer», «Relative reranker threshold» (6–7 Dec 2026) |

## Context

Some shown quotes open with text about a neighbouring issue before the answer. Every method that cuts the quote loses part of a right answer in some quotes. On the 74 held-out right quotes with labelled answer phrases:

| Method | Answer phrases kept |
|---|---|
| Model trimmer | 70/74 |
| Qwen3 reranker, relative rule | 67/74 |
| Embeddings | 64/74 |
| Cutting at book markers | loses an answer in 12 of 29 |

The developer's rule is that no right answer is lost.

## Decision 1 — Highlight, never cut

**What is shown:**
- Every quote is shown whole, exactly as now.
- The part that answers the question is drawn in the normal ink. The text before and after it is drawn in `ink-muted`.
- A wrong highlight therefore only changes emphasis; no source text is hidden.
- Screen readers read the whole quote.

**How the part is found:**
- The model trimmer (`spikes/fiqh-rag/core/model_trimmer.py`) finds the part: one call per quote to the grader's model, which names the first and last sentence of the answer. Code copies the range.
- It runs in a `focus` step of the root graph, next to the summary, after every branch has finished. Its seconds overlap the summary's.
- Any failure or invalid range gives no highlight.

**Contract:**
- Each quote gains `focus`: `{start, end}` or `null`.
- `start` and `end` are offsets into `quote`, counted in Unicode code points, end exclusive.
- `null` means draw the quote in normal ink: the whole quote answers, or the step did not run or failed.
- The answer gains `focus_pending` (bool). It is true in the partial answer published before the summary, and false in the final answer.

## Decision 2 — The summary comes last, as a step

**Placement:**
- The machine summary moves below the madhhab sections.
- The dropped-summary note moves there too.

**While it is written:**
- Its place shows the same step as the progress list (a pulsing dot and the stage line, still under Reduce Motion), instead of a spinner.
- The pending caption is kept below the step.

## Consequences

- One extra model call per shown quote (DeepSeek V4 Flash on DeepInfra, a few cents per thousand answers). No added wait before the quotes.
- Production changes only after the developer redeploys the Railway `fiqh-agent` service and publishes the app update.
