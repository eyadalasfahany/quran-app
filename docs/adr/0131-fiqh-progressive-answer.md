# 0131 — Fiqh answers written out as they are ready: each section when it is checked, then the summary sentence by sentence

Date: 2026-12-22 · Status: **accepted** (developer, 22 Dec 2026: «I want the text to be streamed like paragraph by
paragraph… we should stream the sections for madhabs, just like we're going to stream the text, so it looks like the
agent is writing», then «do it»). Builds on ADR 0106, 0110, 0114 and 0127. Frame: `FiqhChatSectionsArriving`.

## Context

The answer arrived in two blocks. The service published nothing until all four madhhabs and the fatwas had finished
(the branches run in parallel in one graph step, and the graph's shared state holds no branch before every branch is
done), then the app animated text it already held in full. The summary was written, checked and shown as one block.
The app polled every 2 s.

Research (cited in the build log «Progressive answer»): products that must check text before showing it hold each piece
back until its check passes and then release it — sentence-level buffers (SentGuard, arXiv 2606.02041), NeMo Guardrails'
streaming output rails, Guardrails AI's per-validator chunks. Checking while text is already on screen (OpenAI guardrails'
streaming mode, Portkey) lets unchecked text flash first, which our rule forbids.

## Decision

1. **Each section is published when it is checked.** A branch sends its own checked result through LangGraph's custom
   stream (`core/section_ready.py`) the moment it finishes. The question runner publishes the finished sections as a
   `partial` answer, **in the answer's fixed order**: a section is shown once it and every section before it have
   finished, so the page only grows at its end and never moves. The rest are listed in `answer.pending_sections`.
2. **The contract** gains `answer.pending_sections` (the branches still being searched, in order; `[]` when done). The
   API checks that shown and pending sections never overlap and together are every searched section.
3. **The app writes each section out** as it arrives (the existing word-by-word reveal), one after another, and shows
   the next section's progress line below the written ones while it waits. Polling is every 1 s.
4. **The summary is checked whole, as before, then written out sentence by sentence** (option B). The writer, the
   citation check and the one judge call are unchanged, and the summary stays all-or-nothing.
5. The opening line (ADR 0127) waits until every section is in, because it names which sources had a text.

## Not chosen

- **Checking each summary sentence as the model streams it (option A).** It shows the first sentence sooner, but costs a
  judge call per sentence and cannot keep the check that every madhhab with a quote is covered.
- **Server-sent events instead of polling.** Laravel would hold long responses open, Railway's proxy timeouts would need
  checking, and streaming bodies in the app are unverified; at 1 s polling the gain is small.

## Consequences

- Older app versions read the growing prefix of sections as before, ignore the new field, and keep working.
- A run that fails after its first sections were shown still ends as a failure, as before.
