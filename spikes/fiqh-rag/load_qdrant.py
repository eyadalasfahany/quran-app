"""Loads data/library into a new Qdrant collection (ADR 0107), then checks it and optionally points an alias at it.

    uv run python load_qdrant.py --url URL --collection NAME [--alias fiqh_library] [--limit N] [--start-row R]

The API key is read from the environment variable QDRANT_API_KEY only. Passages are streamed line by line from
data/library/passages.jsonl (row = line number from 0); vectors are read from the memory-mapped vectors.f32 through the
row numbers in rows.json (core/vector_index.py's files). A passage whose row is not in rows.json was refused by the
embedding API and is skipped and counted. Nothing holds all passages or all vectors in memory.
"""

import argparse
import json
import os
import sys
import time
from collections import Counter
from collections.abc import Iterator
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit

import numpy as np
from qdrant_client import QdrantClient

from core.qdrant_loader import QdrantLoader
from core.vector_index import FORMAT, META_FILE, ROWS_FILE, VECTORS_FILE

HERE = Path(__file__).resolve().parent
PASSAGES = HERE / "data" / "library" / "passages.jsonl"
VECTORS = HERE / "data" / "library" / "vectors"
KEY_ENV = "QDRANT_API_KEY"
SAMPLE_SIZE = 50  # rows checked, spread evenly, plus the first and the last
CLIENT_TIMEOUT = 120  # seconds per request


def client_url(url: str) -> str:
    """The URL with its port spelled out. qdrant-client connects to port 6333 when the URL names none, even for an
    https address; a Railway domain (and the cloud session's proxy) serves only 443 (5 Dec 2026, the first load was
    reset at connect)."""
    parts = urlsplit(url)
    if parts.port is None and parts.scheme == "https":
        return urlunsplit(parts._replace(netloc=f"{parts.netloc}:443"))
    return url


def read_index(folder: Path) -> tuple[int, list[int], np.memmap]:
    """(dims, row numbers in file order, memory-mapped vectors) of a built vector index."""
    meta = json.loads((folder / META_FILE).read_text())
    if meta["format"] != FORMAT or meta["distance"] != "cosine":
        raise ValueError(f"{folder} has an unsupported vector index format: {meta}")
    rows = json.loads((folder / ROWS_FILE).read_text())
    if len(rows) != meta["count"] or meta["count"] == 0:
        raise ValueError(f"{folder}: rows.json holds {len(rows)} rows, meta.json says {meta['count']}")
    vectors = np.memmap(folder / VECTORS_FILE, dtype=np.float32, mode="r", shape=(meta["count"], meta["dims"]))
    return meta["dims"], rows, vectors


def iter_passages(path: Path) -> Iterator[tuple[int, dict]]:
    """(row, passage) for every line of passages.jsonl, read one line at a time."""
    with open(path, encoding="utf-8") as f:
        for row, line in enumerate(f):
            yield row, json.loads(line)


def iter_points(
    passages: Path,
    position: dict[int, int],
    vectors: np.memmap,
    *,
    start: int,
    limit: int | None,
    sample_rows: set[int],
    samples: dict[int, dict],
    counts: Counter,
) -> Iterator[tuple[int, np.ndarray, dict]]:
    """Yields (row, vector, passage) for rows from `start` on. Sampled passages are kept for the check; rows without a
    vector are counted as skipped."""
    for row, passage in iter_passages(passages):
        if limit is not None and row >= limit:
            break
        if row in sample_rows:
            samples[row] = passage
        pos = position.get(row)
        if pos is None:
            counts["skipped"] += 1
            continue
        if row < start:
            continue
        yield row, np.asarray(vectors[pos], dtype=np.float32), passage


def pick_sample(rows: list[int]) -> list[int]:
    """SAMPLE_SIZE rows spread evenly over `rows` (in order), including the first and the last."""
    if len(rows) <= SAMPLE_SIZE:
        return list(rows)
    last = len(rows) - 1
    indices = sorted({round(i * last / (SAMPLE_SIZE - 1)) for i in range(SAMPLE_SIZE)})
    return [rows[i] for i in indices]


def parse_args(argv: list[str] | None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--url", required=True, help="Qdrant server URL")
    parser.add_argument("--collection", required=True, help="new collection name")
    parser.add_argument("--alias", help="point this alias at the collection after the checks pass")
    parser.add_argument("--limit", type=int, help="load only rows below N")
    parser.add_argument("--start-row", type=int, default=0, help="resume: upload from this row (the collection exists)")
    args = parser.parse_args(argv)
    if args.start_row < 0 or (args.limit is not None and args.limit <= 0):
        parser.error("--start-row must be 0 or more, --limit more than 0")
    return args


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    api_key = os.environ.get(KEY_ENV, "")
    if not api_key:
        print(f"{KEY_ENV} is not set", file=sys.stderr)
        return 2

    dims, rows, vectors = read_index(VECTORS)
    position = {row: pos for pos, row in enumerate(rows)}
    eligible = [row for row in rows if args.limit is None or row < args.limit]
    sample = pick_sample(eligible)

    client = QdrantClient(url=client_url(args.url), api_key=api_key, timeout=CLIENT_TIMEOUT)
    loader = QdrantLoader(client, args.collection, dims)
    if args.start_row > 0 and client.collection_exists(args.collection):
        print(f"resuming {args.collection} from row {args.start_row}", flush=True)
    else:
        loader.create()

    counts: Counter = Counter()
    samples: dict[int, dict] = {}
    started = time.monotonic()
    written = loader.upload(
        iter_points(
            PASSAGES,
            position,
            vectors,
            start=args.start_row,
            limit=args.limit,
            sample_rows=set(sample),
            samples=samples,
            counts=counts,
        )
    )
    print(
        f"points written {written}, skipped {counts['skipped']} (refused by the embedding API), "
        f"{time.monotonic() - started:.0f} s",
        flush=True,
    )

    loader.finish()
    try:
        report = loader.check(samples, sample, expected_count=len(eligible))
    except RuntimeError as error:
        print(f"CHECK FAILED: {error}", file=sys.stderr)
        return 1
    print(report, flush=True)
    if args.alias:
        loader.alias(args.alias)
        print(f"alias {args.alias} -> {args.collection}", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
