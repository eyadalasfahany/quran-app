"""Step 2: embed every passage (batched, cached, rate-limited) and build the keyword and vector indexes.

Usage: uv run python build_index.py [--library]   (`--library`: the library (batches 1 and 2) into data/library/, not the spike index)
"""

import argparse
import math
import time

from core.config import EMBED_BATCH, REQUESTS_PER_MINUTE, ROOT, index_paths
from core.keyword_index import KeywordIndex
from core.limiter import CountingLimiter
from core.passage import Passage
from core.vector_index import LABELS, VectorIndex
from nv import EMBEDDER


def index_all(passages: list[Passage], index: VectorIndex) -> tuple[int, int]:
    """Embeds the passages in batches through the cache and upserts each batch at once, so no batch's vectors are kept
    (131,736 vectors held as Python lists needed over 13 GB). A passage the API refuses is logged and left out, never
    silently truncated. Returns (vectors added, dims)."""
    added = dims = 0
    for start in range(0, len(passages), EMBED_BATCH):
        batch = passages[start : start + EMBED_BATCH]
        vectors = EMBEDDER.embed_documents_or_none([p.text for p in batch])
        rows = []
        for row, (p, vec) in enumerate(zip(batch, vectors), start=start):
            if vec is None:
                print(f"  NOT EMBEDDED (refused by the API, {len(p.text)} chars): {p.text[:60]}")
                continue
            if not dims:
                dims = len(vec)
                index.create(dims)
            rows.append((row, vec, {k: getattr(p, k) for k in LABELS}))
        index.add(rows)
        added += len(rows)
        print(
            f"  embedded {min(start + EMBED_BATCH, len(passages))}/{len(passages)}  requests so far: {CountingLimiter.requests}",
            end="\r",
        )
    print()
    return added, dims


def folder_mb(path) -> float:
    return sum(f.stat().st_size for f in path.rglob("*") if f.is_file()) / 1e6


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("--library", action="store_true", help="index the library (data/library/) instead of the spike")
    passages_file, keyword_path, vector_path = index_paths(args.parse_args().library)
    passages = Passage.read_jsonl(passages_file)
    batches = math.ceil(len(passages) / EMBED_BATCH)
    print(
        f"{len(passages)} passages → up to {batches} embedding requests (~{batches / REQUESTS_PER_MINUTE:.1f} min at {REQUESTS_PER_MINUTE}/min; cached ones are free)"
    )

    t = time.time()
    index = VectorIndex(vector_path)
    added, dims = index_all(passages, index)
    index.close()
    KeywordIndex(keyword_path).build([p.text for p in passages])

    print(
        f"vectors: {added}/{len(passages)}  dims: {dims}  requests: {CountingLimiter.requests}  time: {time.time() - t:.0f}s"
    )
    print(
        f"disk: vectors {folder_mb(vector_path):.0f} MB, bm25 {folder_mb(keyword_path):.1f} MB, cache {folder_mb(ROOT / '.cache'):.0f} MB"
    )
