"""Step 2: embed every passage (batched, cached, rate-limited) and build the keyword and vector indexes."""

import math
import time

from core.config import EMBED_BATCH, KEYWORD_PATH, PASSAGES_FILE, REQUESTS_PER_MINUTE, ROOT, VECTOR_PATH
from core.keyword_index import KeywordIndex
from core.limiter import CountingLimiter
from core.passage import Passage
from core.vector_index import LABELS, VectorIndex
from nv import EMBEDDER


def embed_all(texts: list[str]) -> list[list[float] | None]:
    """Batches through the cache; a passage the API refuses is logged and left out, never silently truncated."""
    vectors: list[list[float] | None] = []
    for start in range(0, len(texts), EMBED_BATCH):
        batch = EMBEDDER.embed_documents_or_none(texts[start : start + EMBED_BATCH])
        for text, vec in zip(texts[start : start + EMBED_BATCH], batch):
            if vec is None:
                print(f"  NOT EMBEDDED (refused by the API, {len(text)} chars): {text[:60]}")
        vectors += batch
        print(
            f"  embedded {min(start + EMBED_BATCH, len(texts))}/{len(texts)}  requests so far: {CountingLimiter.requests}",
            end="\r",
        )
    print()
    return vectors


def folder_mb(path) -> float:
    return sum(f.stat().st_size for f in path.rglob("*") if f.is_file()) / 1e6


if __name__ == "__main__":
    passages = Passage.read_jsonl(PASSAGES_FILE)
    batches = math.ceil(len(passages) / EMBED_BATCH)
    print(
        f"{len(passages)} passages → up to {batches} embedding requests (~{batches / REQUESTS_PER_MINUTE:.1f} min at {REQUESTS_PER_MINUTE}/min; cached ones are free)"
    )

    t = time.time()
    vectors = embed_all([p.text for p in passages])
    rows = [(i, v, {k: getattr(p, k) for k in LABELS}) for i, (p, v) in enumerate(zip(passages, vectors)) if v]
    VectorIndex(VECTOR_PATH).build(rows)
    KeywordIndex(KEYWORD_PATH).build([p.text for p in passages])

    print(
        f"vectors: {len(rows)}/{len(passages)}  dims: {len(rows[0][1])}  requests: {CountingLimiter.requests}  time: {time.time() - t:.0f}s"
    )
    print(
        f"disk: qdrant {folder_mb(VECTOR_PATH):.0f} MB, bm25 {folder_mb(KEYWORD_PATH):.1f} MB, cache {folder_mb(ROOT / '.cache'):.0f} MB"
    )
