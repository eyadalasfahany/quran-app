"""Embeds the Shamela rows and appends them to the live collection in place (plan docs/plans/fiqh-shamela-library.md,
step 8). Existing points are never written; the alias is not moved.

    uv run python append_qdrant.py --url URL [--collection fiqh_library] [--limit N] [--dry-run] [--skip N | --resume]

Keys: QDRANT_API_KEY, and the embedder's (FIQH_EMBED_MODEL = DeepInfra's Nemotron, the index's vectors; core/config.py).
Every embedding call goes through the shared limiter and the disk cache. --dry-run embeds nothing and writes nothing: it
prints the rows the passages would take. Prints counts, requests and time; never book text.
"""

import argparse
import os
import random
import sys
import threading
import time

from qdrant_client import QdrantClient

from build_shamela import OUT
from core.cached_embeddings import CachedEmbeddings
from core.config import ACTIVE_EMBED_MODEL, EMBED_BATCH
from core.limiter import CountingLimiter
from core.passage import Passage
from core.qdrant_append import QdrantAppend, payload
from core.qdrant_search import ALIAS
from load_qdrant import CLIENT_TIMEOUT, KEY_ENV, client_url

SAMPLE = 50
LOCAL = threading.local()


def embed(texts: list[str]) -> list[list[float] | None]:
    """One embedder per worker thread: each embedder serialises its own calls; all share the provider's limiter."""
    if not hasattr(LOCAL, "embedder"):
        LOCAL.embedder = CachedEmbeddings(ACTIVE_EMBED_MODEL)
    return LOCAL.embedder.embed_documents_or_none(texts)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", required=True)
    parser.add_argument("--collection", default=ALIAS)
    parser.add_argument("--limit", type=int, help="only the first N passages of the file")
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--skip", type=int, default=0, help="resume: the first N passages are already written")
    parser.add_argument("--resume", action="store_true",
                        help="skip every passage up to the live max row (writes go in row order, so a failed run resumes)")
    parser.add_argument("--workers", type=int, default=3, help="batches embedded at once (the limiter still holds)")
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
    if args.resume:
        args.skip = max(args.skip, append.max_row() - first + 1)
        print(f"resume: {args.skip:,} passages already written, {len(passages) - args.skip:,} to go")
        if args.skip >= len(passages):
            print("nothing to write")
    print(f"embedder {ACTIVE_EMBED_MODEL}; collection {args.collection}: {before:,} points, max row {append.max_row():,}")
    print(f"{len(passages):,} passages → rows {first:,}–{first + len(passages) - 1:,}")
    probe = passages[args.skip : args.skip + EMBED_BATCH]
    if probe:  # one real batch first: a bad key, or an API refusing most texts, fails here in seconds, not hours later
        vectors = embed([p.text for p in probe])
        refused = sum(v is None for v in vectors)
        print(f"embedder check: {len(probe) - refused} of {len(probe)} embedded, {CountingLimiter.requests} requests")
        if refused > len(probe) // 2:
            raise RuntimeError(f"embedder check: {refused} of {len(probe)} texts refused; is the API key valid?")
    if args.dry_run:
        return 0
    started = time.monotonic()
    if args.skip and append.row_of(passages[args.skip - 1].id) != first + args.skip - 1:
        raise RuntimeError(f"--skip {args.skip}: passage {args.skip - 1} is not at row {first + args.skip - 1}")
    todo = passages[args.skip :]
    written = append.append(append.points(todo, first + args.skip, embed, EMBED_BATCH, args.workers))
    after = client.count(args.collection, exact=True).count
    print(f"written {written:,}, refused by the embedding API {append.refused}, points {before:,} → {after:,}, "
          f"{CountingLimiter.requests} requests, {time.monotonic() - started:.0f} s")  # fmt: skip
    if fresh and not args.skip and after != before + written:
        raise RuntimeError(f"expected {before + written:,} points, found {after:,}")
    rows = {first + i: p for i, p in enumerate(passages)}
    sample = random.Random(0).sample(sorted(rows), min(SAMPLE, len(rows)))
    present = {p.id for p in client.retrieve(args.collection, ids=sample)}
    print(append.check({r: {**payload(rows[r]), "row": r} for r in sample if r in present}))
    client.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
