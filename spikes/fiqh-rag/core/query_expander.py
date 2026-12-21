"""Multi-query search (RAG-Fusion): before the search, the question is restated as a few short phrasings in the words
the fiqh books and fatwas use, and every phrasing is searched with the question itself; the ranked lists are fused
with reciprocal rank fusion. The phrasings only steer search: they are never shown, cited or used as an answer, and
every quote is still checked letter for letter against its source.

Why: an asker's wording is often not the books' wording (a modern or colloquial name for a thing the books name
otherwise), so a search on the question alone can miss every passage that answers it (vocabulary mismatch).
Method and sources: multi-query rewriting fused with RRF, Raudaschl, "RAG-Fusion" (2023) and Rackauckas, "RAG-Fusion:
a New Take on Retrieval-Augmented Generation" (arXiv 2402.03367); query rewriting for retrieval, Ma et al. 2023
(arXiv 2305.14283); HyDE, Gao et al. 2022 (arXiv 2212.10496); RRF, Cormack et al. 2009. The original question stays
one of the searched queries, so a weak phrasing can add passages but never remove what the question finds.
Any failure fails open: the question alone is searched, as before."""

import logging

from langchain_core.language_models import BaseChatModel

from core.config import MULTI_QUERIES, MULTI_QUERY_MAX_CHARS
from core.search_queries import SearchQueries
from core.tool_caller import ToolCaller

logger = logging.getLogger(__name__)

PROMPT = """اكتب من 2 إلى {n} صيغ بحث قصيرة للسؤال الفقهي التالي، بالألفاظ التي تستعملها كتب الفقه والفتاوى في هذه المسألة بعينها.
- استعمل المصطلح الفقهي للمسألة، والاسم الذي تسمي به كتب الفقه الشيءَ المسؤول عنه إذا سمّاه السائل باسم آخر.
- كل صيغة عن المسألة نفسها، لا عن مسألة قريبة منها، ولا تضف شرطًا أو حالًا لم يذكرها السائل.
- لا تذكر أي حكم، ولا دليلًا، ولا مذهبًا، ولا اسم كتاب.

السؤال: {question}"""


class QueryExpander:
    def __init__(self, llm: BaseChatModel, n: int = MULTI_QUERIES):
        self.llm, self.n, self._caller = llm, n, None

    @property
    def caller(self) -> ToolCaller:
        """Bound on first use, so building a graph binds no tool before a question is asked."""
        if self._caller is None:
            self._caller = ToolCaller(self.llm, SearchQueries, attempts=1)
        return self._caller

    def queries(self, question: str) -> list[str]:
        """The question first, then up to `n` distinct phrasings; the question alone on any failure."""
        try:
            answer, error = self.caller.call(PROMPT.format(n=self.n, question=question))
        except Exception as failure:  # noqa: BLE001 (a failed expansion keeps the plain search)
            logger.warning("query expansion failed (%s); the question is searched alone", type(failure).__name__)
            return [question]
        if answer is None:
            logger.warning("query expansion gave no phrasings (%s)", "error" if error else "no tool call")
            return [question]
        out, seen = [question], {question.strip()}
        for phrasing in answer.queries:
            text = phrasing.strip()[:MULTI_QUERY_MAX_CHARS]
            if text and text not in seen:
                seen.add(text)
                out.append(text)
            if len(out) > self.n:
                break
        return out
