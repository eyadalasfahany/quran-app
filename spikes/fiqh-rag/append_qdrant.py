"""Embeds the Shamela rows and appends them to the live collection in place (plan docs/plans/fiqh-shamela-library.md,
step 8). Existing points are never written; the alias is not moved.

    uv run python append_qdrant.py --url URL [--collection fiqh_library] [--limit N] [--dry-run]

Keys: QDRANT_API_KEY, and the embedder's (FIQH_EMBED_MODEL = DeepInfra's Nemotron, the index's vectors; core/config.py).
Every embedding call goes through the shared limiter and the disk cache. --dry-run embeds nothing and writes nothing: it
prints the rows the passages would take. Prints counts, requests and time; never book text.
"""

import argparse
import os
import random
import sys
import time

from qdrant_client import QdrantClient

from build_shamela import OUT
from core.config import ACTIVE_EMBED_MODEL, EMBED_BATCH
from core.limiter import CountingLimiter
from core.passage import Passage
from core.qdrant_append import QdrantAppend, payload
from core.qdrant_search import ALIAS
from load_qdrant import CLIENT_TIMEOUT, KEY_ENV, client_url
from nv import EMBEDDER

SAMPLE = 50


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", required=True)
    parser.add_argument("--collection", default=ALIAS)
    parser.add_argument("--limit", type=int, help="only the first N passages of the file")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    key = os.environ.get(KEY_ENV, "")
    if not key:
        print(f"{KEY_ENV} is not set", file=sys.stderr)
        return 1
    passages = Passage.read_jsonl(OUT)[: args.limit]
    client = QdrantClient(url=client_url(args.url), api_key=key, timeout=CLIENT_TIMEOUT)
    append = QdrantAppend(client, args.collection)
    before = client.count(args.collection, exact=True).count
    first = append.first_row(passages[0])
    fresh = first == append.max_row() + 1  # not a resumed run: every written point is new
    print(f"embedder {ACTIVE_EMBED_MODEL}; collection {args.collection}: {before:,} points, max row {append.max_row():,}")
    print(f"{len(passages):,} passages → rows {first:,}–{first + len(passages) - 1:,}")
    if args.dry_run:
        return 0
    started = time.monotonic()
    written = append.append(append.points(passages, first, EMBEDDER.embed_documents_or_none, EMBED_BATCH))
    after = client.count(args.collection, exact=True).count
    print(f"written {written:,}, refused by the embedding API {append.refused}, points {before:,} → {after:,}, "
          f"{CountingLimiter.requests} requests, {time.monotonic() - started:.0f} s")  # fmt: skip
    if fresh and after != before + written:
        raise RuntimeError(f"expected {before + written:,} points, found {after:,}")
    rows = {first + i: p for i, p in enumerate(passages)}
    sample = random.Random(0).sample(sorted(rows), min(SAMPLE, len(rows)))
    present = {p.id for p in client.retrieve(args.collection, ids=sample)}
    print(append.check({r: {**payload(rows[r]), "row": r} for r in sample if r in present}))
    client.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
