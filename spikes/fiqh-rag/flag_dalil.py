"""Mark every passage in a Qdrant collection with the dalil flag (ADR 0114, plan step 4). No embeddings, no LLM.

    uv run python flag_dalil.py --url URL [--collection fiqh_library] [--count-only]

Key: QDRANT_API_KEY. First run with --count-only: it counts flagged passages and prints a few ids to read; nothing is
written. Then run without it to write the flag and the missing payload indexes.
"""

import argparse
import os
import sys
import time

from qdrant_client import QdrantClient

from core.qdrant_dalil_flag import QdrantDalilFlag
from core.qdrant_search import ALIAS
from load_qdrant import CLIENT_TIMEOUT, KEY_ENV, client_url


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", required=True)
    parser.add_argument("--collection", default=ALIAS)
    parser.add_argument("--count-only", action="store_true", help="count and sample; write nothing")
    args = parser.parse_args()
    key = os.environ.get(KEY_ENV, "")
    if not key:
        print(f"{KEY_ENV} is not set", file=sys.stderr)
        return 1
    client = QdrantClient(url=client_url(args.url), api_key=key, timeout=CLIENT_TIMEOUT)
    flag = QdrantDalilFlag(client, args.collection)
    started = time.monotonic()
    if not args.count_only:
        print(f"indexes added: {flag.ensure_indexes() or 'none'}", flush=True)
    result = flag.backfill(write=not args.count_only)
    total = result["flagged"] + result["unflagged"]
    share = result["flagged"] / total if total else 0.0
    print(
        f"{'counted' if args.count_only else 'written'}: {result['flagged']} of {total} passages flagged ({share:.1%}), "
        f"{result['no_text']} without text, {time.monotonic() - started:.0f} s",
        flush=True,
    )
    print(f"flagged sample: {result['samples']['flagged']}", flush=True)
    print(f"unflagged sample: {result['samples']['unflagged']}", flush=True)
    client.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
