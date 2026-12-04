"""Checks a library reader's picks file against its cards (standard library only; no API).

For each card in the file: every pick is one of the card's candidates; `none` agrees with `picks`; every pick has a
reason with at least one «quotation» of 25 characters or more; every quotation (each part of «a … b» separately) is
in its passage letter for letter, whitespace aside. The same rules as build_heldout.py, so build_library_labels.py
can rely on them.

Usage: python3 -I library-picks/check_picks.py library-picks/d01.json [more files]   (from spikes/fiqh-rag)
       python3 -I library-picks/check_picks.py --show d01-hanafi                     (print one card, texts in full)
"""

import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
DRAFT = HERE.parent / "library_labels.draft.json"
PASSAGES = HERE / "passages-at-labelling.jsonl"
MIN_QUOTE = 25


def squash(text: str) -> str:
    return " ".join(text.split())


def quotation_parts(reason: str) -> list[str]:
    parts = (squash(x).strip(" .،") for q in re.findall(r"«([^»]+)»", reason) for x in re.split(r"…|\.\.\.", q))
    return [x for x in parts if x]


def problems(picks: dict, cards: dict, texts: dict) -> list[str]:
    found = []
    for cid, pick in picks.items():
        card = cards.get(cid)
        if card is None:
            found.append(f"{cid}: no such card")
            continue
        candidates = {c["passage_id"] for c in card["candidates"]}
        for key in ("picks", "none", "reasons", "missing", "web_sources"):
            if key not in pick:
                found.append(f"{cid}: missing field {key!r}")
        chosen = pick.get("picks", [])
        if set(chosen) - candidates:
            found.append(f"{cid}: not a candidate: {sorted(set(chosen) - candidates)}")
        if pick.get("none") != (not chosen):
            found.append(f"{cid}: none={pick.get('none')} but {len(chosen)} picks")
        for pid in chosen:
            reason = pick.get("reasons", {}).get(pid, "")
            parts = quotation_parts(reason)
            if not any(len(x) >= MIN_QUOTE for x in parts):
                found.append(f"{cid} {pid}: no «quotation» of {MIN_QUOTE}+ characters in the reason")
            text = squash(texts.get(pid, ""))
            found += [f"{cid} {pid}: not in the passage: «{x[:70]}»" for x in parts if x not in text]
    return found


def load() -> tuple[dict, dict]:
    cards = {c["card"]: c for c in json.loads(DRAFT.read_text(encoding="utf-8"))}
    texts = {}
    with PASSAGES.open(encoding="utf-8") as f:
        for line in f:
            p = json.loads(line)
            texts[p["id"]] = p["text"]
    return cards, texts


if __name__ == "__main__":
    cards, texts = load()
    if sys.argv[1] == "--show":
        card = cards[sys.argv[2]]
        print(f"{card['card']}  {card['question']}  ({card['branch']}): {len(card['candidates'])} candidates\n")
        for c in card["candidates"]:
            print(
                f"=== {c['passage_id']}  {c['citation']}  {c['title']}  found by {c['found_by']}\n{texts[c['passage_id']]}\n"
            )
        sys.exit(0)
    bad = []
    for name in sys.argv[1:]:
        bad += problems(json.loads(Path(name).read_text(encoding="utf-8")), cards, texts)
    print("\n".join(bad) if bad else "all picks and quotations check out")
    sys.exit(1 if bad else 0)
