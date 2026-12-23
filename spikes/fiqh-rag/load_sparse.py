"""Add BM25 sparse vectors to an existing Qdrant collection (the 6 Dec dense load). No embeddings, no LLM.

    uv run python load_sparse.py --url URL [--collection fiqh_library]

Key: QDRANT_API_KEY. Scrolls payloads and writes `bm25` term weights from each point's exact text.
"""

import argparse
import os
import sys
import time

from qdrant_client import QdrantClient

from core.qdrant_search import ALIAS
from core.qdrant_sparse import QdrantSparse
from load_qdrant import CLIENT_TIMEOUT, KEY_ENV, client_url


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", required=True)
    parser.add_argument("--collection", default=ALIAS)
    args = parser.parse_args()
    key = os.environ.get(KEY_ENV, "")
    if not key:
        print(f"{KEY_ENV} is not set", file=sys.stderr)
        return 1
    client = QdrantClient(url=client_url(args.url), api_key=key, timeout=CLIENT_TIMEOUT)
    sparse = QdrantSparse(client, args.collection)
    print(sparse.ensure(), flush=True)
    started = time.monotonic()
    written = sparse.backfill()
    count = client.count(args.collection, exact=True).count
    print(f"sparse vectors on {written} of {count} points, {time.monotonic() - started:.0f} s", flush=True)
    client.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
