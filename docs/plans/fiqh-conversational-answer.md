# Fiqh answers that read like a conversation: research and direction (14 Dec 2026)

**Developer (14 Dec 2026):** «I want the model to be like I'm talking with someone, it's now being like a searching mechanism not AI». He approved the direction:
- the cited answer first, quotes below as evidence;
- short opening and closing sentences in the assistant's own voice, with no ruling in them;
- clarifying questions;
- follow-ups;
- speed.

He asked for RAG research first, and added: «we can have also at the end the model has a conversation, like "do you want also to know about…"».

**Rules that stay (root `CLAUDE.md`, «Fiqh RAG spike»):**
- No ruling in the model's own words. Every claim is a checked quote, or a summary sentence that cites checked quotes and is checked.
- «لم نجد نصًا» when nothing is found.
- The «not a fatwa» notice.
- Nothing here is built before a frame is drawn and approved (ADR 0087) and an ADR is written.

## Research (subagent, 14 Dec 2026; every URL checked in that session)

**A. How cited assistants lay out an answer**
- Every product read puts the prose answer first, with numbered inline markers. The source text opens on hover or tap. None leads with source blocks.
  - NotebookLM: https://support.google.com/notebooklm/answer/16179559
  - Perplexity: https://www.perplexity.ai/help-center/en/articles/10352895-how-does-perplexity-work.md
  - ChatGPT search: https://openai.com/index/introducing-chatgpt-search/
  - Google AI Overviews moved links next to the text: https://9to5google.com/2026/10/15/google-ai-mode-overviews-links/
  - Consensus puts word-for-word quotes under a short summary: https://consensus.app/home/blog/consensus-meter/
- Claude's Citations API returns uncited connecting text and cited spans as separate blocks. The cited text is extracted, not generated: https://platform.claude.com/docs/en/build-with-claude/citations

**B. Fluent but faithful**
- **ALCE:** an NLI check of citations agrees with humans at κ 0.70 (recall) and 0.53 (precision). The best systems lacked full support about half the time on ELI5. https://arxiv.org/abs/2305.14627
- **Audit of four generative search engines:** 51.5% of sentences were fully supported and 74.5% of citations supported their sentence. **Fluency and perceived utility were inversely correlated with citation quality.** https://arxiv.org/abs/2304.09848
- **Citations raise trust even when random,** and trust falls once users check them: https://arxiv.org/abs/2501.01303
- **Quote first, then answer** helps in every comparison: https://www.anthropic.com/research/prompting-long-context
- **Detecting a sentence with no claim:** the best published classifier (ClaimBuster data, English debates) scores F1 0.94 on non-check-worthy and 0.84 on check-worthy sentences (https://arxiv.org/abs/2002.07725). No Arabic or fiqh «states no ruling» classifier with reported accuracy was found.

**C. Clarifying questions**
- They help most for short, ambiguous queries (Qulac, https://arxiv.org/abs/1907.06554).
- Weak clarifying questions hurt, and skipping is then better (https://research.tudelft.nl/en/publications/users-meet-clarifying-questions-toward-a-better-understanding-of-).
- LLMs judge *when* a query is ambiguous poorly, and prompting adds little (CLAMBER, https://arxiv.org/abs/2405.12063).
- Clarified answers get *less* scrutiny: users accepted wrong answers 39% → 52% (https://arxiv.org/html/2611.01087v1).
- Users prefer tapping options to typing (NN/g, https://www.nngroup.com/articles/ai-chatbots-design-guidelines/).

**D. Follow-ups and closing offers («هل تريد أن تعرف أيضًا عن…؟»)**
- **Rewriting a follow-up into a standalone question** is the established method (https://arxiv.org/abs/2004.14652, QReCC https://arxiv.org/abs/2010.04898). No study compares reusing shown quotes with searching again.
- **Suggested follow-ups:**
  - They are valued in most conversation types.
  - They should be buttons, follow where the user is, and not revisit what they passed on (NN/g, above).
  - Model-generated suggestions can be irrelevant. One paper grounds them in real related questions instead (https://link.springer.com/article/10.1007/s00799-026-00445-z).
  - Suggestion buttons raise how often users follow the bot (https://arxiv.org/pdf/2505.08894).
  - Perplexity shows three (its share of queries is reported only second-hand, unverified).
- **No benchmark** checks that a suggested follow-up can be answered from the library.

**E. Speed**
- Trust did not change between 2, 9 and 20 s to the first token. 2 s answers were rated *less* thoughtful, and 20 s frustrated some users on advice tasks (https://arxiv.org/html/2604.06183v1).
- Streaming speed matters more than the first delay (https://www.sciencedirect.com/science/article/abs/pii/S1875952126001357).
- Streaming faster than reading speed adds nothing (https://arxiv.org/pdf/2404.16283).
- Don't autoscroll a long streamed answer (NN/g).

**F. Islamic QA assistants**
- **Ansari** (140k conversations):
  - It answers from retrieved texts, but only about 65% of answers cite primary sources.
  - It presents positions without judging between them.
  - It challenged false premises 96% of the time.
  - Grounding is «necessary but not sufficient», and faithful citation makes answers longer and slower.
  - https://arxiv.org/html/2608.20390
- **Usul.ai** cites every answer and tells users to treat it as search, not fatwa: https://usul.ai/about
- **Accuracy differs by madhhab** (GPT-4o 56% Hanafi vs 37% Maliki) and is worse in Arabic. Knowing when not to answer matters: https://arxiv.org/html/2508.08287v1
- **IslamicLegalBench:** best model 67.65% correct, 21.25% hallucination: https://arxiv.org/html/2602.21226

## What it means for the design (proposal, waiting for the developer)

1. **Answer first.** The reply opens with the cited summary, written as a direct reply; each «[١]» opens its quote. The quotes stay below, one tap from their numbers, never hidden so deep that checking takes effort (B: fluency hides weak support, citations raise trust even when wrong). The letter-for-letter check and the summary check stay the gate.
2. **Quote first, then write.** The model picks and checks the quotes before it writes the reply. This is today's order, and it is the method the evidence supports.
3. **Opening and closing in the assistant's voice: fixed templates with slots, not free text.**
   - No published classifier can prove a free sentence states no ruling (best about 84–94% F1, English).
   - So these sentences come from a small i18n set filled by code: the madhhabs found, those with «لم نجد نصًا», whether they agree or differ, measured from the sections, never written by the model.
   - Example: «هذه مسألة اختلف فيها المذاهب؛ إليك ما وجدته في كتبنا:».
4. **Closing offers («هل تريد أن تعرف أيضًا عن…؟»):**
   - Two or three tappable buttons.
   - The model proposes candidate questions; code runs a search for each and shows only those whose passages pass the quote check, so no topic the library can't answer is offered.
   - Offers are neutral questions, never rulings, and never repeat an earlier turn.
   - This costs extra search calls per answer: to be measured.
5. **Clarifying questions only on a measured signal,** shown as two to four tappable options. The model's own sense of ambiguity is unreliable (CLAMBER), and weak questions hurt. The signal is, for example, the found quotes splitting on clearly different cases (CLAMBER, Zou). Last of the five to build.
6. **Follow-ups:** the intent call already writes a standalone question (ADR 0114). Reusing the shown quotes is tested on the dev questions before it is adopted, since no evidence compares it with a new search.
7. **Speed:** show «أبحث في الكتب…» at once, then stream the reply at reading speed, with no autoscroll. Speed is not the main lever for trust, so it does not drive the order of work.
8. **Honest coverage:** say per madhhab what was and wasn't found, and keep the standing notice. This is as Ansari and Usul do, and a must given uneven accuracy by madhhab.

**Next:** the developer decides point 3 (templates vs model-written lines) and point 4 (extra search cost for grounded offers). Then come an ADR, the frame `FiqhChatAnswerConversational` (awaiting approval), and the steps.

## Decided and built (developer, 21 Dec 2026; ADR 0127)

The developer left points 3 and 4 to the recommendation («make all improvements you can… frames are accepted»):
- **Point 3: templates.** The opening line is fixed i18n text filled by code from the section statuses
  (`FiqhOpeningLine`); the progress steps speak in the first person.
- **Point 4: offers, one call, grounded by code.** Up to three follow-up questions after the answer
  (`core/follow_up_offers.py`, `FiqhFollowUps`). The model proposes; code keeps a question only if it names something
  the shown quotes mention that the question did not. They are not pre-searched (no extra searches); a tapped offer
  goes through the whole pipeline.
- **Not built yet:** answer-first order (point 1), clarifying questions (point 5), reusing quotes for follow-ups
  (point 6), agreement/difference wording in the opening line (needs a measured comparison).
- Frame: `FiqhChatConversational`.
