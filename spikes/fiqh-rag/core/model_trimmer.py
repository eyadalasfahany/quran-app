"""Model trimmer, after the context step: one model call per quote with two or more sentences, which may only TRIM.

The model names the first and last sentence of the connected part that answers the question (its ruling, the scholars'
disagreement or the evidence), with what is needed to understand it. Code copies that range from the passage: the new
quote is a slice of whole sentences and must be a substring of the quote it replaces. Anything else (no tool call, an
error, an invalid range, a text that is not in the quote) keeps the quote as it is, so a quote is never dropped and the
model can never reject one. The calls of one branch run in parallel threads (ThreadPoolExecutor).

The prompt is general: it names no question, topic, book or ruling. Sentence numbering follows the span extractor's
(core/span_extractor.py); its two-job prompt is not reused. The grader's model and fallback are passed in by the branch
graph, so the trimmer and the grader are the same model (core/graph_factory.py: grader_llms)."""

import time
from concurrent.futures import ThreadPoolExecutor

from langchain_core.language_models import BaseChatModel

from core.claim import Claim
from core.config import RETRIES
from core.quote_trimmer import Located, PassagesFor, QuoteTrimmer, locate, resolve, stat, unchanged
from core.tool_caller import ToolCaller
from core.trim_range import TrimRange

SECONDS_DIGITS = 3  # the wall time of a call is reported to this many decimals in the stats

PROMPT = """السؤال: {question}
فيما يلي اقتباس من كتاب فقه، جمله مرقمة هكذا: <1> <2> <3>. قد يبدأ الاقتباس أو ينتهي بكلام في مسألة أخرى.
اذكر رقم أول جملة وآخر جملة من الجزء المتصل الذي فيه حكم المسألة المسؤول عنها أو خلاف العلماء فيها أو دليلها، مع ما لا يُفهم ذلك إلا به (كالسؤال قبل جوابه، والقول قبل دليله).
لا تحذف من هذا الجزء شيئًا. إن لم تكن متأكدًا، أو كان الاقتباس كله في المسألة، فاذكر أول جملة وآخر جملة من الاقتباس كله.

{numbered}"""


def _numbered(located: Located) -> str:
    """The units of the quote, numbered from 1: «<1> first sentence <2> second sentence …»."""
    passage, units = located
    return " ".join(f"<{k}> {passage.text[s:e]}" for k, (s, e) in enumerate(units, start=1))


def _quote_for(claim: Claim, located: Located, answer: TrimRange | None) -> str | None:
    """The slice of whole sentences the answer names, or None when the answer is missing, invalid, or not a substring of
    the quote it would replace."""
    if answer is None:
        return None
    passage, units = located
    if not 1 <= answer.first <= answer.last <= len(units):
        return None
    quote = passage.text[units[answer.first - 1][0] : units[answer.last - 1][1]]
    return quote if quote and quote in claim.quote else None


class ModelTrimmer(QuoteTrimmer):
    def __init__(
        self,
        llm: BaseChatModel,
        fallback: BaseChatModel | None = None,  # asked when llm gives no answer (as the grader's fallback)
        attempts: int = RETRIES,
    ):
        self.caller = ToolCaller(
            llm, TrimRange, attempts, fallback=ToolCaller(fallback, TrimRange) if fallback else None
        )

    def _ask(self, question: str, located: Located) -> tuple[TrimRange | None, float]:
        """The model's answer for one quote and the wall time of the call. Any failure is no answer."""
        prompt = PROMPT.format(question=question, numbered=_numbered(located))
        started = time.perf_counter()
        try:
            answer, _ = self.caller.call(prompt)
        except Exception:  # noqa: BLE001 (any failure keeps the quote as it is)
            answer = None
        return answer, round(time.perf_counter() - started, SECONDS_DIGITS)

    def trim(self, question: str, claims: list[Claim], passages_for: PassagesFor) -> tuple[list[Claim], list[dict]]:
        """The claims, each trimmed by the model's range where it gives a valid one, and one stats dict per claim in the
        same order. Quotes with two or more sentences are asked in parallel; the others are not asked at all."""
        lookup = resolve(passages_for)
        located = [locate(c, lookup(c)) for c in claims]
        asked = [i for i, loc in enumerate(located) if loc is not None and len(loc[1]) >= 2]
        answers: dict[int, tuple[TrimRange | None, float]] = {}
        if asked:
            with ThreadPoolExecutor(max_workers=len(asked)) as pool:
                futures = {i: pool.submit(self._ask, question, located[i]) for i in asked}
                answers = {i: f.result() for i, f in futures.items()}
        out_claims, out_stats = [], []
        for i, (claim, loc) in enumerate(zip(claims, located)):
            if i not in answers:
                out_claims.append(claim)
                out_stats.append({**unchanged(claim, loc), "range": None, "seconds": 0.0})
                continue
            answer, seconds = answers[i]
            quote = _quote_for(claim, loc, answer)
            if quote is None:
                out_claims.append(claim)
                out_stats.append({**unchanged(claim, loc), "range": None, "seconds": seconds})
                continue
            kept = answer.last - answer.first + 1
            out_claims.append(Claim(passage_id=claim.passage_id, quote=quote))
            out_stats.append(
                {
                    **stat(claim, quote, len(loc[1]), kept, []),
                    "range": [answer.first, answer.last],
                    "seconds": seconds,
                }
            )
        return out_claims, out_stats
