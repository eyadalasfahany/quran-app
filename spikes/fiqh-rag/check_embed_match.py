"""Does a DeepInfra embedding model write the same vectors as NVIDIA's for the same text? (step 6, notes §3.6.2)

For each format of the model (or the one named with `|<format>`): embeds the first N spike passages and the dev
questions with it, and compares each text's vector with NVIDIA's vector for that text. NVIDIA's vectors are read from
the disk cache only and are never sent to NVIDIA; a text with no cached vector is skipped and counted. The cosine per
text is printed (min, median, max) with the requests sent. No threshold decides anything: the numbers are reported,
and the last line names the format with the higher median.

Usage: uv run python check_embed_match.py --model "deepinfra:nvidia/Nemotron-3.5-Embed-1B-BF16" [--n 20]
"""

import argparse
import json
import math
import statistics

from core import embed_formats
from core.cached_embeddings import CachedEmbeddings
from core.config import EMBED_MODEL, PASSAGES_FILE, ROOT
from core.limiter import CountingLimiter
from core.passage import Passage
from core.store import STORE


def nvidia_vector(text: str, input_type: str) -> list[float] | None:
    """NVIDIA's cached vector for this text, or None. Read from the cache only: no request is ever sent here."""
    raw = STORE.get(STORE.key("embed", EMBED_MODEL, input_type, text))
    return json.loads(raw) if raw else None


def cosine(a: list[float], b: list[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    return dot / (math.sqrt(sum(x * x for x in a)) * math.sqrt(sum(y * y for y in b)))


def check(model: str, passages: list[str], questions: list[str]) -> dict:
    """Embed the texts with one canonical model string; the cosine of each text against NVIDIA's cached vector."""
    embedder = CachedEmbeddings(model=model)
    before = CountingLimiter.requests
    reference = [(t, "passage", nvidia_vector(t, "passage")) for t in passages]
    reference += [(q, "query", nvidia_vector(q, "query")) for q in questions]
    present = [(t, kind, ref) for t, kind, ref in reference if ref is not None]
    skipped = len(reference) - len(present)
    passage_rows = [(t, ref) for t, kind, ref in present if kind == "passage"]
    query_rows = [(t, ref) for t, kind, ref in present if kind == "query"]
    vectors = embedder.embed_documents([t for t, _ in passage_rows])  # one batch; no request when there are none
    vectors += [embedder.embed_query(t) for t, _ in query_rows]
    cosines = [cosine(ref, mine) for (_, ref), mine in zip(passage_rows + query_rows, vectors)]
    return {
        "model": embedder.model,
        "pairs": len(cosines),
        "skipped": skipped,
        "requests": CountingLimiter.requests - before,
        "cosines": cosines,
    }


def describe(result: dict) -> str:
    c = result["cosines"]
    head = (
        f"{result['model']}: pairs {result['pairs']}  skipped (no NVIDIA vector) {result['skipped']}  "
        f"requests {result['requests']}"
    )
    if not c:
        return head + "  (no pairs to compare: no NVIDIA vectors in the cache)"
    return head + f"\n    cosine min {min(c):.4f}  median {statistics.median(c):.4f}  max {max(c):.4f}"


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("--model", required=True, help='e.g. "deepinfra:nvidia/Nemotron-3.5-Embed-1B-BF16"')
    args.add_argument("--n", type=int, default=20, help="spike passages to compare")
    opts = args.parse_args()
    passages = [p.text for p in Passage.read_jsonl(PASSAGES_FILE)[: opts.n]]
    evalset = json.loads((ROOT / "evalset.json").read_text(encoding="utf-8"))
    questions = [row["question"] for row in evalset]
    results = [check(m, passages, questions) for m in embed_formats.strings(opts.model)]
    for result in results:
        print(describe(result))
    scored = [r for r in results if r["cosines"]]
    if scored:
        best = max(scored, key=lambda r: statistics.median(r["cosines"]))
        print(f"higher median cosine to NVIDIA's vectors: {best['model']}")
    print(f"API requests: {CountingLimiter.requests}")
