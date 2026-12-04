"""Drafts a held-out evaluation set: new questions, never used to tune anything (project rule).

Best practice (TREC-style pooling, expert-verified ground truth): candidate passages for each question and madhhab
are pooled from several independent methods (hybrid search, vector-only, BM25-only, and a hand-written word
pattern), so the test is not limited to what our own search finds; the developer then confirms the right pages,
can add a page none of them found, or marks that the book has nothing on it.

Usage: uv run python draft_heldout.py   → heldout.draft.json (candidates for the developer's review)
"""

import json
import re

from core.branches import BRANCHES
from core.config import ROOT
from core.hybrid_search import HybridSearch
from core.keyword_index import KeywordIndex
from core.limiter import CountingLimiter
from core.normalize import normalize_ar
from core.windows import make_windows
from nv import EMBEDDER

OUT = ROOT / "heldout.draft.json"
DEPTH = 5  # candidates taken from each method
SNIPPET = 320  # characters shown per candidate

# question → word pattern on the normalised text (one of the four pooling methods; written before any search ran)
QUESTIONS = {
    "هل المضمضة والاستنشاق واجبان في الوضوء؟": r"المضمضه|الاستنشاق",
    "هل يجب مسح جميع الرأس في الوضوء؟": r"مسح (جميع|بعض|كل) الراس|مسح الراس|بعض الراس",
    "هل النية شرط في صحة الوضوء؟": r"النيه (في|شرط)|بغير نيه|بلا نيه|ينوي",
    "ما مدة المسح على الخفين؟": r"(يوم وليله|ثلاثه ايام)|مده المسح|توقيت المسح",
    "هل يطهر جلد الميتة بالدباغ؟": r"الدباغ|دبغ|جلد الميته|جلود الميته",
    "هل يجوز التيمم بغير التراب؟": r"(بالتراب|الصعيد|بالرمل|بالنوره|بالجص|بالحجر)",
    "هل القيء ينقض الوضوء؟": r"القيء|القي |قاء|القلس",
    "هل يجوز للمحدث مس المصحف؟": r"مس المصحف|المصحف|لا يمسه الا المطهرون",
    "هل تخليل اللحية واجب في الوضوء؟": r"تخليل اللحيه|يخلل لحيته|اللحيه الكثه",
    "هل الترتيب في الوضوء واجب؟": r"الترتيب|مرتبا|نكس الوضوء|منكسا",
    "هل الموالاة في الوضوء واجبة؟": r"الموالاه|التفريق|فرق وضوءه|جف",
    "هل القهقهة في الصلاة تنقض الوضوء؟": r"القهقهه|قهقه|ضحك",
}


def pool(origins: dict[int, list[str]], rows_found: list[int], method: str, depth: int = DEPTH) -> None:
    """Add a method's top `depth` rows to the pool, remembering which methods found each row."""
    for row in rows_found[:depth]:
        origins.setdefault(row, []).append(method)


def snippet(passage, question: str, pattern: re.Pattern) -> str:
    """The window that best shows why this passage is a candidate: the first pattern hit, else the window with the
    best BM25 score for the question (no API call)."""
    windows = make_windows(passage)
    hit = next((w for w in windows if pattern.search(normalize_ar(w.text))), None)
    if hit is None and windows:
        index = KeywordIndex()
        index.build([w.text for w in windows])
        best = index.search(question, 1)
        hit = windows[best[0][0]] if best else windows[0]
    return hit.text[:SNIPPET] if hit else passage.text[:SNIPPET]


if __name__ == "__main__":
    search = HybridSearch.open()
    rows = []
    try:
        for question, pat in QUESTIONS.items():
            pattern = re.compile(pat)
            for branch, labels in BRANCHES.items():
                if branch == "fatwas":
                    continue
                madhhab = labels["madhhab"]
                mask = search._mask(**labels)
                origins: dict[int, list[str]] = {}
                hybrid = search.search(question, DEPTH, **labels)
                pool(origins, [search.passages.index(p) for p in hybrid], "hybrid")
                pool(
                    origins,
                    [r for r, _ in search.vector.search(EMBEDDER.embed_query(question), DEPTH, **labels)],
                    "vector",
                )
                pool(origins, [r for r, _ in search.keyword.search(question, DEPTH, mask)], "bm25")
                hits = [
                    (len(pattern.findall(normalize_ar(p.text))), i)
                    for i, p in enumerate(search.passages)
                    if p.madhhab == madhhab and pattern.search(normalize_ar(p.text))
                ]
                pool(origins, [i for _, i in sorted(hits, reverse=True)], "pattern")
                candidates = []
                for row, found_by in origins.items():
                    p = search.passages[row]
                    candidates.append({
                        "passage_id": p.id, "citation": p.citation, "volume": p.volume, "page": p.page_start,
                        "page_end": p.page_end, "title": p.title, "found_by": found_by,
                        "snippet": snippet(p, question, pattern),
                    })  # fmt: skip
                candidates.sort(key=lambda c: (c["volume"], c["page"]))
                rows.append({"question": question, "branch": branch, "candidates": candidates})
    finally:
        search.vector.close()
    OUT.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    n = sum(len(r["candidates"]) for r in rows)
    print(
        f"{len(QUESTIONS)} questions × 4 madhhabs → {n} candidates → {OUT.name}   API requests: {CountingLimiter.requests}"
    )
