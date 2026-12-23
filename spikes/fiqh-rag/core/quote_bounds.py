"""Where a fast quote starts and ends (ADR 0114, plan step 6): one model call per answer, after the context step.

A fast quote is the window the picker chose (fixed-size packs of whole sentences, core/windows.py), widened to its
evidence. Window edges follow length, not the text: a quote can start with a sentence that refers back to text not
shown, or stop before a list it announces is complete, or run into the next issue (build log, «Fast mode on dev: two
blind Opus readers», 9 Dec 2026). So each quote is shown to the model with up to BOUNDS_SENTENCES sentences before and
after it, every sentence numbered, and the model names the first and last sentence of the connected part that reads on
its own. Code copies that range from the source text, so the quote stays exact and made of whole sentences; it may grow
or shrink.

Kept only when all hold, else the quote keeps its bounds (this step never drops a quote): the range lies in the block,
the new quote still holds the evidence the picker copied for it (core/evidence_span.py), it is at most BOUNDS_MAX_CHARS,
and it passes the quote check against the passage it is cited from.

Method: extractive span selection by an LLM over numbered sentences, code copying the span (as the span extractor and
the model trimmer here, core/span_extractor.py, core/model_trimmer.py; LangChain `LLMChainExtractor`; RECOMP, FILCO in
notes §3.8), with one job only (the bounds; the pick and the evidence are already decided), the lesson of the 3 Dec span
extractor. Unlike the trimmer it may also widen, since sentence-window retrieval shows that the unit a reader needs is
often wider than the unit retrieved (LlamaIndex `SentenceWindowNodeParser`). The prompt names no question, topic, book or
ruling."""

from langchain_core.language_models import BaseChatModel

from core.bounds_answer import BoundsAnswer
from core.claim import Claim
from core.config import BOUNDS_MAX_CHARS, BOUNDS_SENTENCES, CONTEXT_MAX_CHARS, RETRIES
from core.context import context_blocks, cover
from core.evidence_span import evidence_span
from core.quote_check import quote_problem
from core.section_neighbours import SectionNeighbours
from core.tool_caller import ToolCaller

PROMPT = """السؤال: {question}

فيما يلي مقاطع من كتب الفقه، لكل مقطع رقم، وجمله مرقمة هكذا: <1> <2> <3>. في كل مقطع اقتباس اختير للإجابة (ذُكرت حدوده)، ومعه جمل قبله وبعده.
لكل مقطع اذكر رقم أول جملة وآخر جملة من الجزء المتصل الذي يُفهم وحده:
- ابدأ من حيث يبدأ الكلام في هذه المسألة، بحيث لا يحيل أول الجزء إلى كلام غير معروض (كالسؤال قبل جوابه، والقول قبل دليله).
- وانتهِ حيث يتم المعنى، ولا تقطع دليلًا أو تعدادًا قبل تمامه.
- لا تُدخل ما قبله أو بعده من مسائل أخرى، ولا تحذف الدليل الذي في الاقتباس.
إن كانت حدود الاقتباس صحيحة فاذكرها نفسها. لا تكتب أي نص من عندك.

{blocks}"""


def _block_text(k: int, block: dict) -> str:
    units, lo, hi = block["units"], block["lo"], block["hi"]
    first = min(a for a, _ in block["claims"].values()) - lo + 1
    last = max(b for _, b in block["claims"].values()) - lo + 1
    text = block["joined"].text
    numbered = " ".join(f"<{j}> {text[units[u][0] : units[u][1]]}" for j, u in enumerate(range(lo, hi + 1), start=1))
    return f"[مقطع {k}] (الاقتباس: من <{first}> إلى <{last}>)\n{numbered}"


class QuoteBounds:
    def __init__(self, llm: BaseChatModel, neighbours: SectionNeighbours | None, fallback: BaseChatModel | None = None):
        self.caller = ToolCaller(
            llm, BoundsAnswer, RETRIES, fallback=ToolCaller(fallback, BoundsAnswer) if fallback else None
        )
        self.neighbours = neighbours

    def bound(self, state: dict, labels: dict[str, str]) -> dict:
        """{"kept", "shown", "shown_parts", "bounds"} with each quote's new bounds where valid; {} with no quote."""
        kept = state.get("kept") or []
        if not kept:
            return {}
        blocks = context_blocks(state, BOUNDS_SENTENCES, self.neighbours, CONTEXT_MAX_CHARS)
        if not blocks:
            return {}
        prompt = PROMPT.format(
            question=state["question"], blocks="\n\n".join(_block_text(k, b) for k, b in enumerate(blocks, start=1))
        )
        try:
            answer, error = self.caller.call(prompt)
        except Exception as e:  # noqa: BLE001 (any failure keeps every quote as it is)
            answer, error = None, type(e).__name__
        if answer is None:
            return {"bounds": {"error": error or "no tool call"}}
        ranges = {r.block: r for r in answer.ranges}
        evidence = state.get("evidence", [])
        shown = dict(state.get("shown", {}))
        parts = dict(state.get("shown_parts", {}))
        replaced: dict[int, Claim | None] = {}  # kept index → new quote (the block's first claim) or None (merged in)
        changed = 0
        for k, block in enumerate(blocks, start=1):
            new = self._quote(block, ranges.get(k), kept, evidence, labels)
            if new is None:
                continue
            quote, passage = new
            members = sorted(block["claims"])
            if all(kept[i].quote == quote.quote for i in members):
                continue
            changed += 1
            for i in members:
                replaced[i] = None
            replaced[members[0]] = quote
            shown[quote.passage_id] = passage
            parts[quote.passage_id] = block["parts"]
        if not changed:
            return {"bounds": {"changed": 0, "blocks": len(blocks)}}
        out = [replaced.get(i, c) for i, c in enumerate(kept) if replaced.get(i, c) is not None]
        return {
            "kept": out,
            "shown": shown,
            "shown_parts": parts,
            "bounds": {"changed": changed, "blocks": len(blocks)},
        }

    def _quote(self, block: dict, answer, kept: list[Claim], evidence: list[dict], labels: dict[str, str]):
        """(new quote, passage it is cited from) for one block, or None when the answer is missing or not valid."""
        if answer is None:
            return None
        lo, hi, units, joined = block["lo"], block["hi"], block["units"], block["joined"]
        if not 1 <= answer.first <= answer.last <= hi - lo + 1:
            return None
        start, end = units[lo + answer.first - 1][0], units[lo + answer.last - 1][1]
        if end - start > BOUNDS_MAX_CHARS:
            return None
        quote = Claim(passage_id=block["origin"], quote=joined.text[start:end])
        for i in block["claims"]:  # the evidence each quote showed must still be shown
            if evidence_span(kept[i], evidence) is not None and evidence_span(quote, evidence) is None:
                return None
        passage = cover(self.neighbours, joined, block["parts"], start, end)
        if quote_problem(quote, [passage], labels):
            return None
        return quote, passage
