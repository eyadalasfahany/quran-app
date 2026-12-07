"""Measurement only (no API): how many passages quote the Quran or a hadith, found by matching word runs against our own
corpora (Tanzil's simple text; the ten pinned fawazahmed0 collections in data/hadith/, the app's Phase 7 source).

Method (research in the build log, 7 Dec 2026): normalise a search copy only (no tashkeel or tatweel, alef/ya/ta marbuta
forms unified, letters only), then exact word n-gram lookup, as the IslamicEval 2025 systems do first; no fuzzy step yet.
- Quran: a passage quotes an ayah when N_QURAN consecutive words match the ayah text.
- Hadith: the collections' text carries the isnad, so n-grams shared by more than MAX_HADITH_SPREAD hadiths (chains,
  names, formulae) are dropped, measured from the collections themselves; n-grams that are also Quran are left to the
  Quran side.
Usage: uv run python measure_dalil.py [--sample N]
"""

import argparse
import json
import random
import re
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).parent
TANZIL = ROOT.parent.parent / "packages/quran-text-check/data/tanzil-quran-simple-1.1.txt"
HADITH = ROOT / "data/hadith"
ATHAR = ROOT / "data/athar"  # more hadith and Companion collections: Sunni (Shamela) copies from OpenITI, one per book
LIBRARY = ROOT / "data/library/passages.jsonl"
LABELS = [ROOT / "grader_labels.json", ROOT / "heldout_grader_labels.json"]
N_QURAN = (3, 4, 5)
N_HADITH = 6
MAX_HADITH_SPREAD = 100
MIN_HADITH_RUN = (
    8  # words in one merged matched stretch: shorter runs were formulae and chain pieces (probe, 7 Dec 2026)
)
MAX_LIBRARY_SHARE = (
    0.0005  # a hadith n-gram in more than this share of library passages is a formula, not a hadith text
)

DIACRITICS = re.compile(r"[ؐ-ًؚ-ٰٟۖ-ۭـ]")
NON_LETTER = re.compile(r"[^ء-ي]+")


def norm_words(text: str) -> list[str]:
    t = DIACRITICS.sub("", text)
    t = re.sub("[إأآٱ]", "ا", t).replace("ى", "ي").replace("ة", "ه").replace("ؤ", "و").replace("ئ", "ي")
    return [w for w in NON_LETTER.split(t) if w]


def grams(words: list[str], n: int):
    for i in range(len(words) - n + 1):
        yield hash(tuple(words[i : i + n]))


def quran_index() -> dict[int, dict[int, str]]:
    index: dict[int, dict[int, str]] = {n: {} for n in N_QURAN}
    for line in TANZIL.read_text(encoding="utf-8").splitlines():
        parts = line.split("|")
        if len(parts) != 3:
            continue
        ref, words = f"{parts[0]}:{parts[1]}", norm_words(parts[2])
        for n in N_QURAN:
            for g in grams(words, n):
                index[n].setdefault(g, ref)
    return index


MARKUP = re.compile(r"PageV\d+P\d+|ms\d+|<[^>]*>|#+|\|")


def athar_units():
    """(ref, text) per OpenITI paragraph (one report each in these collections): "# " opens a paragraph, "~~" continues
    it; metadata lines are skipped and markup removed (the text itself is only searched, never shown)."""
    for f in sorted(ATHAR.glob("*.txt")):
        name = f.stem.split(".")[0] + "." + f.stem.split(".")[1]
        para: list[str] = []
        n = 0
        for line in f.read_text(encoding="utf-8").splitlines():
            if line.startswith(("#META#", "######")):
                continue
            if line.startswith("~~"):
                para.append(line[2:])
                continue
            if para:
                n += 1
                yield f"{name}:{n}", MARKUP.sub(" ", " ".join(para))
            para = [line] if line.startswith("# ") else []
        if para:
            yield f"{name}:{n + 1}", MARKUP.sub(" ", " ".join(para))


def collections(more: bool):
    """(ref, text) for every hadith of the ten app collections, then (with `more`) every athar paragraph."""
    for f in sorted(HADITH.glob("ara-*.json")):
        name = f.stem.removeprefix("ara-")
        for h in json.loads(f.read_text(encoding="utf-8"))["hadiths"]:
            yield f"{name}:{h['hadithnumber']}", h.get("text") or ""
    if more:
        yield from athar_units()


def hadith_index(quran_grams: set[int], more: bool = False) -> dict[int, str]:
    spread: Counter = Counter()
    owner: dict[int, str] = {}
    for ref, text in collections(more):
        seen = set(grams(norm_words(text), N_HADITH))
        spread.update(seen)
        for g in seen:
            owner.setdefault(g, ref)
    return {g: ref for g, ref in owner.items() if spread[g] <= MAX_HADITH_SPREAD and g not in quran_grams}


def match(text: str, q: dict[int, dict[int, str]], h: dict[int, str]) -> dict:
    words = norm_words(text)
    out = {f"q{n}": sorted({q[n][g] for g in grams(words, n) if g in q[n]}) for n in N_QURAN}
    out["h"] = sorted({ref for _, ref in runs(words, N_HADITH, h)})
    return out


def runs(words: list[str], n: int, index: dict[int, str]):
    """Merged stretches of consecutive matching n-grams, at least MIN_HADITH_RUN words long: (text, first ref)."""
    i = 0
    while i <= len(words) - n:
        g = hash(tuple(words[i : i + n]))
        if g in index:
            j = i + n
            while j < len(words) and hash(tuple(words[j - n + 1 : j + 1])) in index:
                j += 1
            if j - i >= MIN_HADITH_RUN:
                yield " ".join(words[i:j]), index[g]
            i = j
        else:
            i += 1


def drop_library_formulae(h: dict[int, str]) -> dict[int, str]:
    """Measured from the library: a hadith n-gram found in too many passages is a formula (honorifics, chain links)."""
    df: Counter = Counter()
    n = 0
    for line in LIBRARY.open(encoding="utf-8"):
        n += 1
        df.update({g for g in grams(norm_words(json.loads(line)["text"]), N_HADITH) if g in h})
    cap = MAX_LIBRARY_SHARE * n
    return {g: ref for g, ref in h.items() if df[g] <= cap}


def pct(a: int, b: int) -> str:
    return f"{a}/{b} ({a / b:.0%})" if b else "0/0"


def main() -> None:
    args = argparse.ArgumentParser()
    args.add_argument("--sample", type=int, default=12, help="matches printed per kind for a look")
    args.add_argument("--more", action="store_true", help="also match the athar collections in data/athar/")
    opts = args.parse_args()
    q = quran_index()
    qgrams = set(q[min(N_QURAN)])
    h = drop_library_formulae(
        hadith_index(set(q[N_HADITH]) if N_HADITH in q else set(grams_of_quran(qgrams)), opts.more)
    )
    print(f"quran n-grams: {', '.join(f'{n}: {len(q[n])}' for n in N_QURAN)}; hadith {N_HADITH}-grams kept: {len(h)}")

    kinds = [f"q{n}" for n in N_QURAN] + ["h"]
    total: Counter = Counter()
    hits: dict[str, Counter] = {k: Counter() for k in kinds + ["q4|h"]}
    samples: dict[str, list] = defaultdict(list)
    for line in LIBRARY.open(encoding="utf-8"):
        p = json.loads(line)
        m, mad = match(p["text"], q, h), p.get("madhhab") or p.get("source_type")
        total[mad] += 1
        for k in kinds:
            if m[k]:
                hits[k][mad] += 1
                samples[k].append((p["id"], m[k][:3]))
        if m["q4"] or m["h"]:
            hits["q4|h"][mad] += 1

    print("\nlibrary passages with a match, per madhhab:")
    for mad in sorted(total):
        print(f"  {mad:<8} " + "  ".join(f"{k} {pct(hits[k][mad], total[mad])}" for k in kinds + ["q4|h"]))
    all_n = sum(total.values())
    print(f"  {'all':<8} " + "  ".join(f"{k} {pct(sum(hits[k].values()), all_n)}" for k in kinds + ["q4|h"]))

    print("\nlabelled quotes (PASS = right quote):")
    for f in LABELS:
        rows = json.loads(f.read_text(encoding="utf-8"))
        for label in ("PASS", "FAIL"):
            sub = [r for r in rows if r.get("label") == label]
            ms = [match(r["quote"], q, h) for r in sub]
            by: dict[str, Counter] = defaultdict(Counter)
            for r, m in zip(sub, ms):
                by[r["branch"]]["n"] += 1
                by[r["branch"]]["any"] += bool(m["q4"] or m["h"])
            line = "  ".join(f"{b} {pct(c['any'], c['n'])}" for b, c in sorted(by.items()))
            print(
                f"  {f.name} {label}: q4 {pct(sum(bool(m['q4']) for m in ms), len(ms))}, "
                f"h {pct(sum(bool(m['h']) for m in ms), len(ms))}, either {pct(sum(bool(m['q4'] or m['h']) for m in ms), len(ms))}"
                f" | per branch (either): {line}"
            )

    random.seed(7)
    for k in ("q3", "q4", "h"):
        print(f"\nsample of {k} matches (passage id, first refs):")
        for pid, refs in random.sample(samples[k], min(opts.sample, len(samples[k]))):
            print(f"  {pid}  {refs}")


def grams_of_quran(_: set[int]) -> set[int]:
    """The Quran's N_HADITH-grams, when N_HADITH is not one of N_QURAN."""
    out: set[int] = set()
    for line in TANZIL.read_text(encoding="utf-8").splitlines():
        parts = line.split("|")
        if len(parts) == 3:
            out.update(grams(norm_words(parts[2]), N_HADITH))
    return out


if __name__ == "__main__":
    main()
