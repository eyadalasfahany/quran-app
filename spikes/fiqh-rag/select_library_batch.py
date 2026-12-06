"""Choose a library batch by rule (developer, 5 Dec 2026), with no model and no API call.

Usage:  uv run python select_library_batch.py --batch batch3 --per-madhhab 25
        uv run python select_library_batch.py --batch batch4 --per-madhhab all --no-death-limit

The rule (core/openiti_catalogue.py, core/copy_measure.py): a madhhab tag matching exactly one madhhab; no usul or
non-Sunni marker; author died before 1350 AH; not already in the library; a copy that is not a Shia copy and not an
uncorrected OCR. Walk the books per madhhab in death-year order, then URI order, and take the first --per-madhhab
books that have a usable copy (--per-madhhab all takes every one). Each copy is pinned first (the HEAD commit of its
OpenITI repo, git ls-remote), then the pinned file is downloaded to data/raw/candidates/<sha[:10]>/ (reused), measured
(the book text after the header), and the best usable one is chosen: a Shamela-based copy first, then the most
characters, then the most full stops. --no-death-limit (developer, 5 Dec 2026, batch 4) drops only the death-year
rule: the catalogue's death year is then not checked (the header's death year is still compared with the
catalogue's, because a large gap means the copy is another author's book). Modern authors are then allowed,
like the Ibn Baz and Ibn Uthaymeen fatwa books; their rights must be cleared before any release. --delete-unchosen
removes the downloaded files of the copies that were not chosen (default off, to save disk).
Title and author come from the copies' metadata, then the chosen file's header, and keep «¶» only if neither has it.
Writes library_<batch>.json (committed) and data/openiti_meta/<batch>_skipped.json. A batch's own books are not counted
as already in the library, so a rerun reproduces the same list.
"""

import argparse
import csv
import json
import re
import subprocess
from collections import Counter
from pathlib import Path

from core.copy_measure import measure, usable
from core.download import download
from core.library_books import LIBRARY
from core.openiti_candidate import Candidate
from core.openiti_catalogue import (
    MADHHAB_TAGS,
    candidates,
    death_reason,
    first_clean,
    first_part,
    print_number,
    shamela_based,
    version_id,
)
from core.openiti_header import author_without_death, header_death_year, header_value

ROOT = Path(__file__).resolve().parent
META = ROOT / "data" / "openiti_meta" / "meta.csv"
RAW_PREFIX = "https://raw.githubusercontent.com/OpenITI/"
KEY_BASE_MAX = 16  # letters of the title part
KEY_CLASH_BASE = 12  # on a clash: this many letters of the title, then the author's letters
KEY_MAX = 20  # the whole key on a clash


def read_rows(path: Path) -> list[dict]:
    with path.open(encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f, delimiter="\t", quoting=csv.QUOTE_NONE))


def pin(url: str) -> tuple[str, str]:
    """(repo, path): the OpenITI repo folder (e.g. 0500AH) and the file path inside its data/ folder."""
    assert url.startswith(RAW_PREFIX), url
    return url[len(RAW_PREFIX) :].split("/", 1)[0], url.split("/data/", 1)[1]


def head_sha(repo: str, cache: dict[str, str]) -> str:
    if repo not in cache:
        out = subprocess.run(
            ["git", "ls-remote", f"https://github.com/OpenITI/{repo}", "HEAD"],
            capture_output=True,
            text=True,
            timeout=60,
            check=True,
        ).stdout
        cache[repo] = out.split()[0]
        assert len(cache[repo]) == 40, out
    return cache[repo]


def letters(value: str) -> str:
    return re.sub(r"[^a-z]", "", value.lower())


def title_letters(book_uri: str) -> str:
    """The title part of a book URI (0483IbnAhmadSarakhsi.Mabsut → Mabsut), letters only, lowercase."""
    return letters(book_uri.split(".", 1)[1]) if "." in book_uri else letters(book_uri)


def author_letters(book_uri: str) -> str:
    """The author part: the URI after its 4-digit year, up to the first dot (0684Qarafi.Dhakhira → qarafi)."""
    match = re.match(r"\d{4}(.*?)\.", book_uri)
    return letters(match[1]) if match else ""


def base_key(book_uri: str) -> str:
    """Lowercase ASCII letters from the title part, at most 16 (passage ids are «[a-z]+-\\d+\\.\\d+-\\d+»)."""
    return title_letters(book_uri)[:KEY_BASE_MAX] or "book"


def key_for(book_uri: str, taken: set[str]) -> str:
    key = base_key(book_uri)
    if key in taken:
        key = (base_key(book_uri)[:KEY_CLASH_BASE] + author_letters(book_uri))[:KEY_MAX]
    if not key or key in taken:
        raise ValueError(f"key clash for {book_uri}: {key}")
    return key


def pinned_copy(row: dict, shas: dict[str, str]) -> tuple[str, str, str]:
    """(repo, sha, path) of a copy: the file at its repo's HEAD commit, not at master."""
    repo, path = pin(row["url"])
    return repo, head_sha(repo, shas), path


def candidate_file(row: dict, sha: str) -> Path:
    """Where a pinned copy is (or will be) downloaded: data/raw/candidates/<sha[:10]>/<version>.txt."""
    return ROOT / "data" / "raw" / "candidates" / sha[:10] / f"{row['versionUri']}.txt"


def download_pinned(row: dict, repo: str, sha: str, path: str) -> Path:
    (ROOT / "data" / "raw" / "candidates" / sha[:10]).mkdir(parents=True, exist_ok=True)
    return download(f"{RAW_PREFIX}{repo}/{sha}/data/{path}", f"candidates/{sha[:10]}/{row['versionUri']}.txt")


def choose_copy(
    cand: Candidate, shas: dict[str, str], prints: dict[str, str], death_limit: bool = True
) -> tuple[dict | None, list[dict]]:
    """The best usable copy (its pin, its measures and its header fields), and the reasons the other copies were dropped.
    One rule for every copy: the Shamela print number must not be used by a library book or by a book already chosen
    in this batch (prints maps print number → key); the file's header death year must be within 10 years of the
    catalogue's (another author's book is left out); then the measures (usable). The header check
    compares two death years to catch another author's book; it is not the death limit and stays on in batch 4.
    `death_limit` is accepted for the caller's symmetry and does not change this function."""
    measured, dropped = [], []
    for row in cand.copies:
        repo, sha, path = pinned_copy(row, shas)
        text = download_pinned(row, repo, sha, path).read_text(encoding="utf-8")
        m = measure(text)
        number = print_number(version_id(row))
        reason = None
        if number in prints:
            reason = f"same print as {prints[number]}"
        if reason is None:  # an identity check (another author's book), not the death limit: always on
            reason = death_reason(header_death_year(text), cand.death)
        if reason is None:
            reason = usable(m)
        if reason:
            dropped.append({"version": version_id(row), "reason": reason, **m})
            continue
        measured.append(
            {
                "row": row,
                "repo": repo,
                "sha": sha,
                "path": path,
                "m": m,
                "title_header": header_value(text, "020.BookTITLE"),
                "author_header": header_value(text, "010.AuthorNAME") or header_value(text, "001.AuthorNAME"),
            }
        )
    if not measured:
        return None, dropped
    best = min(measured, key=lambda c: (not shamela_based(c["row"]), -c["m"]["chars"], -c["m"]["full_stops"]))
    return best, dropped


def metadata_field(cand: Candidate, best: dict, column: str, header: str) -> tuple[str, bool]:
    """A metadata value when the header has none: the first copy's value with no «¶» (the chosen copy first), else
    the first value as it is. The bool is True when «¶» is kept (listed in the output). The header is tried by the
    caller first (display_title / display_author)."""
    ordered = [best["row"]] + [r for r in cand.copies if r is not best["row"]]
    value = first_clean([r[column] for r in ordered])
    if value:
        return value, False
    return first_part(best["row"][column]), True


def display_title(cand: Candidate, best: dict) -> tuple[str, bool]:
    """What the batch shows as the title: the chosen file's BookTITLE when it has one without «¶», else the metadata."""
    header = best["title_header"]
    if header and "¶" not in header:
        return header, False
    return metadata_field(cand, best, "title_ar", "")


def display_author(cand: Candidate, best: dict) -> tuple[str, bool]:
    """What the batch shows as the author: the chosen file's AuthorNAME without «(المتوفى: …)» when it has one without
    «¶», else the metadata."""
    header = author_without_death(best["author_header"])
    if header and "¶" not in header:
        return header, False
    return metadata_field(cand, best, "author_ar", "")


def per_madhhab_arg(value: str) -> int | None:
    """A number of books per madhhab, or «all» (None: no cap)."""
    if value == "all":
        return None
    if not value.isdecimal() or int(value) < 1:
        raise argparse.ArgumentTypeError(f"--per-madhhab takes a number or «all», not {value!r}")
    return int(value)


def delete_unchosen(cand: Candidate, best: dict, shas: dict[str, str]) -> int:
    """Delete the downloaded files of the copies that were not chosen; returns how many were removed."""
    removed = 0
    for row in cand.copies:
        if row is best["row"]:
            continue
        _, sha, _ = pinned_copy(row, shas)
        path = candidate_file(row, sha)
        if path.exists():
            path.unlink()
            removed += 1
    return removed


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--batch", required=True, help="batch name, e.g. batch3 (writes library_<batch>.json)")
    ap.add_argument("--per-madhhab", type=per_madhhab_arg, required=True, help="a number, or «all» for no cap")
    ap.add_argument("--no-death-limit", action="store_true", help="skip the death-year rule only (batch 4)")
    ap.add_argument("--delete-unchosen", action="store_true", help="delete the downloads of the copies not chosen")
    args = ap.parse_args()
    death_limit = not args.no_death_limit
    cap = "all" if args.per_madhhab is None else str(args.per_madhhab)
    rule = "death < 1350 AH" if death_limit else "no death-year limit (--no-death-limit)"

    out = ROOT / f"library_{args.batch}.json"
    skipped_out = ROOT / "data" / "openiti_meta" / f"{args.batch}_skipped.json"
    own = {b["key"] for b in json.loads(out.read_text(encoding="utf-8"))} if out.exists() else set()
    library = [b for b in LIBRARY if b.key not in own]  # this batch's own books are not "already in the library"
    have = {b.path.split("/")[1] for b in library}
    taken = {b.key for b in library}

    by_madhhab, left_out = candidates(read_rows(META), have, death_limit=death_limit)
    prints = {n: b.key for b in library if (n := print_number(b.path.split("/")[-1]))}  # library print numbers
    chosen, skipped, shas, downloads, kept_marks, deleted = [], [], {}, 0, [], 0
    print(f"{args.batch}: {cap} per madhhab, rule: madhhab tag, no usul or non-Sunni, {rule}")
    for madhhab in MADHHAB_TAGS:
        got = []
        for cand in by_madhhab[madhhab]:
            if args.per_madhhab is not None and len(got) == args.per_madhhab:
                break
            downloads += len(cand.copies)
            best, dropped = choose_copy(cand, shas, prints, death_limit=death_limit)
            if best is None:
                skipped.append({"book": cand.book, "title": cand.title, "madhhab": madhhab, "copies": dropped})
                continue
            if args.delete_unchosen:
                deleted += delete_unchosen(cand, best, shas)
            row, m = best["row"], best["m"]
            title, title_kept = display_title(cand, best)
            author, author_kept = display_author(cand, best)
            for field, kept in (("title", title_kept), ("author", author_kept)):
                if kept:
                    kept_marks.append(f"{cand.book} ({field}): {title if field == 'title' else author}")
            key = key_for(cand.book, taken)
            taken.add(key)
            if number := print_number(version_id(row)):
                prints[number] = key  # no two chosen copies share a print number
            got.append({
                "key": key, "title": title, "author": author, "madhhab": madhhab,
                "death_year_ah": cand.death, "repo": best["repo"], "sha": best["sha"], "path": best["path"],
                "version": version_id(row), "chars": m["chars"], "full_stops": m["full_stops"],
                "colons": m["colons"], "page_markers": m["page_markers"], "citable_pages": m["citable_pages"],
                "top_headings": m["top_headings"], "kitab_headings": m["kitab_headings"],
            })  # fmt: skip
        chosen += got
        print(f"\n== {madhhab}: {len(got)} chosen, {sum(1 for s in skipped if s['madhhab'] == madhhab)} skipped"
              f" (no usable copy), {sum(g['chars'] for g in got):,} characters")  # fmt: skip
        for g in got:
            print(f"  + {g['key']:20} {g['death_year_ah']} {g['version']:24} {g['chars']:>10,} chars "
                  f"{g['full_stops']:>7,} stops {g['colons']:>7,} colons  {g['title']}")  # fmt: skip
        for s in skipped:
            if s["madhhab"] == madhhab:
                reasons = ", ".join(f"{d['version']}: {d['reason']}" for d in s["copies"]) or "no copy"
                print(f"  - {s['book']}: {reasons}")
        if args.per_madhhab is not None and len(got) < args.per_madhhab:
            print(f"  ! only {len(got)} of {args.per_madhhab} usable books for {madhhab}")

    out.write_text(json.dumps(chosen, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    skipped_out.write_text(
        json.dumps({"no_usable_copy": skipped, "left_out": left_out}, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    reasons = Counter(b["reason"] for b in left_out)
    print(f"\nTOTAL: {len(chosen)} chosen, {sum(b['chars'] for b in chosen):,} characters, "
          f"{len(skipped)} skipped (no usable copy), {downloads} copies considered")  # fmt: skip
    for madhhab in MADHHAB_TAGS:
        print(f"  {madhhab}: {sum(1 for b in chosen if b['madhhab'] == madhhab)} books")
    if args.delete_unchosen:
        print(f"deleted {deleted} downloaded copies that were not chosen")
    print(f"left out (madhhab-tagged books, by reason): {dict(reasons)}")
    print(f"titles or authors still with «¶» (kept, listed): {len(kept_marks)}")
    for line in kept_marks:
        print(f"  ¶ {line}")
    print(f"wrote {out.relative_to(ROOT)} and {skipped_out.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
