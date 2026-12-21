"""Writes every live passage of the Qdrant collection to data/library/passages.jsonl, in row order, so build_links.py
can run where the library was never built (fiqh-links.yml on GitHub). Qdrant's payload holds every Passage field (plus
`row` and the dalil flag, dropped here), so the file is the live library exactly. No embedding, no model.

    uv run python export_qdrant_passages.py --url URL [--collection fiqh_library] [--out PATH]

Key: QDRANT_API_KEY. Prints counts and time; never book text.
"""

import argparse
import json
import os
import sys
import time
from dataclasses import asdict, fields
from pathlib import Path

from qdrant_client import QdrantClient
from qdrant_client.http import models as M

from core.config import LIBRARY_PASSAGES_FILE, RETRIES
from core.passage import Passage
from core.qdrant_loader import PAUSE, _transient
from core.qdrant_search import ALIAS
from load_qdrant import CLIENT_TIMEOUT, KEY_ENV, client_url

FIELDS = [f.name for f in fields(Passage)]
PAGE = 1000


def passage_line(payload: dict) -> str:
    return json.dumps(asdict(Passage(**{k: payload[k] for k in FIELDS if k in payload})), ensure_ascii=False)


def scroll(client: QdrantClient, collection: str, last: int) -> list:
    """One page of points after row `last`, retried on timeouts, 429 and 5xx (FIQH_RETRIES)."""
    for attempt in range(1, RETRIES + 1):
        try:
            points, _ = client.scroll(
                collection,
                scroll_filter=M.Filter(must=[M.FieldCondition(key="row", range=M.Range(gt=last))]),
                limit=PAGE,
                with_payload=True,
                with_vectors=False,
                order_by=M.OrderBy(key="row", direction=M.Direction.ASC),
            )
            return points
        except Exception as error:
            if attempt == RETRIES or not _transient(error):
                raise
            print(f"scroll attempt {attempt} failed ({type(error).__name__}); retrying", flush=True)
            time.sleep(PAUSE * attempt)
    raise AssertionError("unreachable")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", required=True)
    parser.add_argument("--collection", default=ALIAS)
    parser.add_argument("--out", type=Path, default=LIBRARY_PASSAGES_FILE)
    args = parser.parse_args()
    key = os.environ.get(KEY_ENV, "")
    if not key:
        print(f"{KEY_ENV} is not set", file=sys.stderr)
        return 1
    client = QdrantClient(url=client_url(args.url), api_key=key, timeout=CLIENT_TIMEOUT)
    expected = client.count(args.collection, exact=True).count
    started, written, last = time.monotonic(), 0, -1
    args.out.parent.mkdir(parents=True, exist_ok=True)
    with args.out.open("w", encoding="utf-8") as out:
        while True:  # pages by row (indexed): row > last, ascending
            points = scroll(client, args.collection, last)
            if not points:
                break
            for point in points:
                out.write(passage_line(point.payload or {}) + "\n")
            written += len(points)
            last = int(points[-1].payload["row"])
            if written % 100_000 < PAGE:
                print(f"{written:,} of {expected:,}, {time.monotonic() - started:.0f} s", flush=True)
    client.close()
    print(f"{written:,} passages → {args.out}, {time.monotonic() - started:.0f} s")
    if written != expected:
        print(f"expected {expected:,} points, wrote {written:,}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
