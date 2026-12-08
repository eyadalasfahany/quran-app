"""Round 2 (plan step 8): precision on the built link store, blind reader batches in the round-1 format.

Sample, seeded: AYAH links drawn uniformly from every ayah link in links/passage_links.sqlite (so every book with
links has a chance, in proportion to its links), plus SPLIT links drawn from the links that belong to a run across
ayat (two links in one passage with no letter between them). Links already read in round 1 (same passage and start)
are skipped. Hadith links are not sampled while the build has them off (links/thresholds.json).

Each item is one link as the app shows it: the linked words exactly as stored (code-point offsets into the passage
text), about eight words of context each side, and the ayah text from our own corpus. Output: items.json (with
strata, never shown to a reader) and batch_NN.json (blind). Prints counts only."""

import json
import random
import sqlite3
import sys
from pathlib import Path

HERE = Path(__file__).parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(ROOT))

from core.config import LIBRARY_PASSAGES_FILE  # noqa: E402
from core.passage_lines import PassageLines  # noqa: E402
from core.quran_corpus import QuranCorpus  # noqa: E402
from core.word_spans import word_spans  # noqa: E402

STORE = ROOT / "links" / "passage_links.sqlite"
ROUND1 = HERE.parent / "links-round1" / "items.json"
SEED = 20261209
AYAH = 100
SPLIT = 25
BATCH = 63
CONTEXT_WORDS = 8


def is_split(text: str, link: dict, links: list[dict]) -> bool:
    """True when this link touches another link of the passage with no letter between them (one run across ayat)."""
    for other in links:
        if other is link or other["kind"] != "ayah":
            continue
        lo, hi = (other["end"], link["start"]) if other["end"] <= link["start"] else (link["end"], other["start"])
        if lo <= hi and not any(ch.isalpha() for ch in text[lo:hi]):
            return True
    return False


def main() -> None:
    seen = {(i["passage_id"], i["start"]) for i in json.loads(ROUND1.read_text(encoding="utf-8"))}
    with sqlite3.connect(STORE) as db:
        rows = db.execute("SELECT passage_id, links FROM passage_links ORDER BY passage_id").fetchall()
    all_links = [(pid, i) for pid, raw in rows for i, link in enumerate(json.loads(raw)) if link["kind"] == "ayah"]
    rng = random.Random(SEED)
    rng.shuffle(all_links)
    links_of = {pid: json.loads(raw) for pid, raw in rows}
    wanted = {pid for pid, _ in all_links}
    texts: dict[str, tuple[str, str]] = {}
    for passage in PassageLines(LIBRARY_PASSAGES_FILE):
        if passage.id in wanted:
            texts[passage.id] = (passage.text, passage.book or passage.author)
    picked: list[tuple[str, str, int]] = []
    split_count = ayah_count = 0
    for pid, index in all_links:
        link = links_of[pid][index]
        if (pid, link["start"]) in seen:
            continue
        text = texts[pid][0]
        split = is_split(text, link, links_of[pid])
        if split and split_count < SPLIT:
            picked.append(("split_runs", pid, index))
            split_count += 1
        elif not split and ayah_count < AYAH:
            picked.append(("ayah_random", pid, index))
            ayah_count += 1
        if split_count >= SPLIT and ayah_count >= AYAH:
            break
    quran = {e.number: e.text for e in QuranCorpus()}
    items = []
    for number, (stratum, pid, index) in enumerate(picked, 1):
        text, book = texts[pid]
        link = links_of[pid][index]
        spans = word_spans(text)
        first_word = next(k for k, s in enumerate(spans) if s.start >= link["start"])
        last_word = max(k for k, s in enumerate(spans) if s.end <= link["end"])
        before_from = spans[max(0, first_word - CONTEXT_WORDS)].start
        after_to = spans[min(len(spans) - 1, last_word + CONTEXT_WORDS)].end
        items.append({
            "id": f"r2-{number:04d}",
            "strata": [stratum],
            "kind": "ayah",
            "passage_id": pid,
            "book": book,
            "start": link["start"],
            "end": link["end"],
            "linked_text": text[link["start"] : link["end"]],
            "context_before": text[before_from : link["start"]],
            "context_after": text[link["end"] : after_to],
            "pieces": [{"start": link["start"], "end": link["end"], "text": text[link["start"] : link["end"]],
                        "verse_key": link["verse_key"], "target_text": quran[link["verse_key"]]}],
        })
    rng.shuffle(items)
    for number, item in enumerate(items, 1):
        item["id"] = f"r2-{number:04d}"
    (HERE / "items.json").write_text(json.dumps(items, ensure_ascii=False, indent=1), encoding="utf-8")
    for b in range(0, len(items), BATCH):
        blind = [{"id": i["id"], "kind": i["kind"], "before": i["context_before"], "linked": i["linked_text"],
                  "after": i["context_after"],
                  "targets": [{"ref": p["verse_key"], "text": p["target_text"]} for p in i["pieces"]]}
                 for i in items[b : b + BATCH]]
        (HERE / f"batch_{b // BATCH + 1:02d}.json").write_text(json.dumps(blind, ensure_ascii=False, indent=1),
                                                                encoding="utf-8")
    books = len({i["book"] for i in items})
    print(f"ayah links in store {len(all_links)}; picked ayah_random {ayah_count}, split_runs {split_count}; "
          f"books {books}; batches {-(-len(items) // BATCH)}")


if __name__ == "__main__":
    main()
