"""Read-only check of the Shamela adapter on the real books in data/shamela/. No network, no API, no model: long unpunctuated stretches
that the model would segment get no model breaks here (counted as model_stretches), so passage counts are a
fidelity check, not the production chunking; the section and slice checks do not depend on the breaks.

    uv run python inspect_shamela.py          # 5 books, one per category in turn
    uv run python inspect_shamela.py 12      # 12 books, round robin over the categories
    uv run python inspect_shamela.py --all   # every book in the five category folders

Prints ids and counts only, never book text. Exits 1 if any fidelity check fails."""

import argparse
import collections
import html
import re
import sys
from itertools import zip_longest
from types import SimpleNamespace

from core.chunker import Chunker
from core.config import ROOT
from core.shamela_loader import ShamelaLoader
from core.shamela_refused import ShamelaRefused

DATA = ROOT / "data" / "shamela"
CATEGORIES = {  # folder → (madhhab, source_type); fatwas are madhhab "none" (core/library_books.py FATWA_BOOKS)
    "14__الفقه-الحنفي": ("hanafi", "book"),
    "15__الفقه-المالكي": ("maliki", "book"),
    "16__الفقه-الشافعي": ("shafii", "book"),
    "17__الفقه-الحنبلي": ("hanbali", "book"),
    "22__الفتاوى": ("none", "fatwa"),
}
TAG = re.compile(r"</?[A-Za-z][^<>]*>")  # the markup rule of core/markup.py: a tag starts with an ASCII letter
LITERAL_LT = re.compile(r"<(?![A-Za-z/])")  # a bare «<» (a quotation mark in the source) is text, never markup
ENTITY = re.compile(r"&(?:#[0-9]+|#[xX][0-9a-fA-F]+|[A-Za-z][A-Za-z0-9]*);")


STRETCHES: list[int] = []  # long unpunctuated stretches per book, the ones the model would segment


def no_model(texts):  # the stub the Chunker gets: no model is loaded; the stretches are counted, given no breaks
    STRETCHES.append(len(texts))
    return [[] for _ in texts]


def picked(n: int | None) -> list:
    groups = [sorted(p for p in (DATA / c).iterdir() if p.is_dir()) for c in CATEGORIES]
    order = [b for row in zip_longest(*groups) for b in row if b is not None]
    return order if n is None else order[:n]


def raw_text(rows) -> str:
    """The book text rebuilt from the raw bodies with the tags removed by a separate rule (not shamela_text)."""
    return "\n".join(html.unescape(TAG.sub("", r["body"])).replace("\r", "\n") for r in rows)


def check(loader: ShamelaLoader, passages, sections) -> list[str]:
    """Fidelity failures for one book (an empty list is a pass)."""
    fails = []
    if loader.text != raw_text(loader.rows):
        fails.append("book text is not the raw bodies with tags removed")
    by_id = {f"{s.key}@{s.raw_start}": s for s in sections}
    for s in sections:
        if loader.text[s.raw_start : s.raw_end] != s.text:
            fails.append(f"section {s.raw_start} is not an exact slice of the book text")
    spans = sorted((s.raw_start, s.raw_end) for s in sections)
    pos = 0  # the sections, laid end to end, must cover the book text with only whitespace left out
    for start, end in spans:
        if start < pos or loader.text[pos:start].strip():
            fails.append(f"text dropped or duplicated before {start}")
        pos = end
    if loader.text[pos:].strip():
        fails.append("text dropped after the last section")
    for p in passages:
        s = by_id[p.section_id]
        if s.text[p.offset : p.offset + len(p.text)] != p.text:
            fails.append(f"passage {p.id} is not an exact slice")
    return fails


def markup_patterns(rows, tags: collections.Counter, entities: collections.Counter, literal: collections.Counter):
    for r in rows:
        for field in ("body", "footnotes"):
            s = r.get(field) or ""
            for m in TAG.finditer(s):
                tags[(field, re.sub(r"=\S+", "=…", re.sub(r"'[^']*'|\"[^\"]*\"", "…", m[0])))] += 1
            entities.update((field, e) for e in ENTITY.findall(s))
            literal.update(field for _ in LITERAL_LT.finditer(TAG.sub("", s)))


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("n", nargs="?", type=int, default=5)
    ap.add_argument("--all", action="store_true")
    args = ap.parse_args()
    books = picked(None if args.all else args.n)
    totals = collections.defaultdict(collections.Counter)
    tags, entities, literal = collections.Counter(), collections.Counter(), collections.Counter()
    refused, failed = [], []
    for book in books:
        category = book.parent.name
        madhhab, source_type = CATEGORIES[category]
        bid = book.name.split("__")[0]
        t = totals[category]
        t["folders"] += 1
        try:
            loader = ShamelaLoader(book, madhhab=madhhab, source_type=source_type)
        except ShamelaRefused as e:
            refused.append((category, bid, e.reason))
            t["refused"] += 1
            continue
        t["books"] += 1
        markup_patterns(loader.rows, tags, entities, literal)
        t["pages"] += len(loader.rows)
        t["pages_no_number"] += sum(r["page_num"] is None for r in loader.rows)
        t["parts_not_positive_int"] += sum(_bad_part(r["part"]) for r in loader.rows)
        t["unplaced_titles"] += loader.unplaced_titles
        t["chars"] += len(loader.text)
        sections = loader.sections()
        STRETCHES.clear()
        passages = loader.passages(Chunker(segmenter=SimpleNamespace(breaks=no_model)))
        t["model_stretches"] += sum(STRETCHES)  # passages here cut without the model's breaks (see the docstring)
        t["sections"] += len(sections)
        t["passages"] += len(passages)
        fails = check(loader, passages, sections)
        t["checked"] += 1
        if fails:
            t["failed"] += 1
            failed.append((category, bid, sorted(set(fails))[:3]))
        print(f"{category[:2]} {bid:>6} sections={len(sections):4} passages={len(passages):5} "
              f"chars={len(loader.text):9} unplaced={loader.unplaced_titles:4} {'FAIL' if fails else 'ok'}")  # fmt: skip
    print("\nTOTALS PER CATEGORY")
    for category, t in totals.items():
        print(f"{category}: " + " ".join(f"{k}={v}" for k, v in sorted(t.items())))
    print(f"refused ({len(refused)}): " + ("; ".join(f"{c[:2]} {b} {r}" for c, b, r in refused) or "none"))
    print(f"fidelity failures ({len(failed)}): " + ("; ".join(f"{c[:2]} {b} {f}" for c, b, f in failed) or "none"))
    print("markup patterns in page bodies and footnotes (count):")
    for (field, pattern), n in tags.most_common():
        print(f"  {field:9} {pattern:40} {n}")
    print("entities (decoded to text):", entities.most_common() or "none")
    print("bare «<» kept as text (not a tag):", dict(literal) or "none")
    return 1 if failed else 0


def _bad_part(part) -> bool:
    p = str(part or "").strip()
    return not (p.isdecimal() and int(p) > 0)


if __name__ == "__main__":
    sys.exit(main())
