# 0127 — Fiqh answers that read like a conversation: an opening line, first-person steps and follow-up offers

Date: 2026-12-21 · Status: **accepted** (developer, 21 Dec 2026: «make all improvements you can do to the agent also to
be more of like human answers the question not a robot… frames are accepted»). Builds on ADR 0106, 0107, 0110 and 0114.
Research and options: `docs/plans/fiqh-conversational-answer.md` (14 Dec 2026). Frame: `FiqhChatConversational`.

## Context

The developer finds the fiqh tab reads like a search engine. The 14 Dec research
(`docs/plans/fiqh-conversational-answer.md`) set out what an assistant's voice may and may not add while every claim
stays a checked quote: fixed lines filled by code (no classifier can prove a free sentence states no ruling), and
closing offers shown as buttons. Two decisions were open: point 3 (templates or model-written lines) and point 4 (the
cost of the offers). The developer left both to the recommendation.

## Decision

1. **Opening line, filled by code.** Every answer opens with one line in the assistant's voice («بحثتُ لك في …»). It
   says which sections were searched, where a text was found and where none was, from the answer's own section
   statuses. The wording is fixed in the i18n files; the model writes none of it, so it can state no ruling.
2. **First-person progress.** The progress steps speak as the assistant («أقرأ سؤالك…»، «أبحث في كتب الحنفية…»). The
   service now reports the shared search as a step (`retrieve`, no branch), so the reader no longer sees «نفهم سؤالك…»
   for the whole search.
3. **Follow-up offers «هل تريد أن تعرف أيضًا؟».** After the answer, up to three short questions as buttons. A tap asks
   that question in the same conversation, through the whole checked pipeline.
   - One extra model call (the intent model, DeepSeek V4 Flash, thinking off), run beside the summary, so it adds no
     wait.
   - The model only proposes questions. Code keeps one only if it ends with «؟», is at most 120 characters, does not
     repeat the question, and names something the shown quotes themselves mention that the question did not
     (a content word after Arabic normalisation). An answer with no quote has no offers.
   - The prompt names no question, topic, book or ruling and forbids a ruling, preference, evidence or school name in
     an offer.
   - Any failure shows no offers. `FIQH_OFFERS=0` turns them off without a deploy of code.
4. **Contract:** `answer.offers: list<string>` (at most 3); an answer from an older service reads as none.

## Consequences

- Every rule of the fiqh exception stands: quotes checked letter for letter, the summary checked sentence by sentence,
  «لم نجد نصًا» when nothing is found, the «not a fatwa» notice.
- Offers are not checked to be answerable before they are shown; a tapped offer that finds nothing says «لم نجد نصًا».
  Measuring how often that happens is a follow-up.
- Not built from the 14 Dec list: the answer-first reorder (the summary stays last, ADR 0110), clarifying questions
  (need a measured signal), and per-madhhab agreement wording (needs a measured comparison of the sections).
