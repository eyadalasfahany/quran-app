"""Choosing books from OpenITI's published metadata (data/openiti_meta/meta.csv) by one written rule (developer,
5 Dec 2026): a madhhab tag, no usul or non-Sunni marker, a death year before 1350 AH, not already in the library, and
at least one copy that is neither a Shia copy nor an uncorrected OCR. Pure functions, no network: the downloads and
the copy measures are in select_library_batch.py."""

import re
from collections import defaultdict

from core.openiti_candidate import Candidate

MADHHAB_TAGS = {
    "hanafi": ("فقه حنفي", "الفقه الحنفي", "_HANAFI"),
    "maliki": ("فقه مالكي", "الفقه المالكي", "_MALIKI"),
    "shafii": ("فقه شافعي", "الفقه الشافعي", "_SHAFICI"),
    "hanbali": ("فقه حنبلي", "الفقه الحنبلي", "_HANBALI"),
}
MAX_DEATH_AH = 1349  # authors who died before 1350 AH
USUL = "أصول الفقه"
NON_SUNNI_PREFIXES = ("GAL@shia", "Zaydiyya@")  # matched case-insensitively
NON_SUNNI_ARABIC = ("شيع", "إمامي", "امامي", "زيدي", "إباض", "اباض")
NON_SUNNI_LATIN = ("IBADI", "ZAYDI", "IMAMI", "SHII")  # matched case-insensitively


def tag_list(value: str) -> list[str]:
    return [t.strip() for t in value.split(" :: ") if t.strip()]


def first_part(value: str) -> str:
    """The first of «a :: b» values (OpenITI joins alternative names and tags with « :: »)."""
    return value.split(" :: ")[0].strip()


def version_id(row: dict) -> str:
    """The version's id: the last dot-part of its versionUri (e.g. Shamela0005423-ara1, Shia000123-ara1)."""
    return row["versionUri"].rsplit(".", 1)[-1]


def shamela_based(row: dict) -> bool:
    """A Shamela-based copy: a version id starting «Sham» (Shamela…, Sham19Y…, ShamAY…)."""
    return version_id(row).startswith("Sham")


PRINT = re.compile(r"Sham\w*?(\d{7})")  # Shamela0011444BK1, Sham19Y0014285, ShamAY0034215 → the 7-digit print number
MAX_DEATH_GAP = 10  # years between the header's author and the catalogue's death year


def print_number(name: str) -> str | None:
    """The Shamela print number of a version id or file name (a dot-part that starts with «Sham…» and 7 digits)."""
    for part in name.split("."):
        found = PRINT.match(part)
        if found:
            return found[1]
    return None


def death_reason(header_year: int | None, catalogue_death: int) -> str | None:
    """The copy is another author's book when the header gives a death year more than 10 years from the catalogue's."""
    if header_year is not None and abs(header_year - catalogue_death) > MAX_DEATH_GAP:
        return f"header author died {header_year} H, catalogue {catalogue_death} H"
    return None


def first_clean(values: list[str]) -> str | None:
    """The first value's first part that has no OpenITI line-wrap marker «¶» (in the metadata CSV, a title or author
    can carry one, e.g. «ال¶    شافعي»); None when every value has it or is empty."""
    for value in values:
        part = first_part(value)
        if part and "¶" not in part:
            return part
    return None


def _matches(tag: str, value: str) -> bool:
    return tag == value or tag.endswith("@" + value)


def _madhhabs_matched(tags: list[str]) -> set[str]:
    return {m for m, values in MADHHAB_TAGS.items() if any(_matches(t, v) for t in tags for v in values)}


def madhhab_of(tags: list[str]) -> str | None:
    """The madhhab when the tags match exactly one madhhab; none or several: None (the book is left out)."""
    found = _madhhabs_matched(tags)
    return found.pop() if len(found) == 1 else None


def excluded_reason(tags: list[str]) -> str | None:
    """Book level (tags of all its versions together): usul, or a non-Sunni marker."""
    if any(USUL in t for t in tags):
        return "usul"
    for t in tags:
        low = t.lower()
        if low.startswith(tuple(p.lower() for p in NON_SUNNI_PREFIXES)):
            return "non-sunni"
        if any(m in t for m in NON_SUNNI_ARABIC) or any(m in t.upper() for m in NON_SUNNI_LATIN):
            return "non-sunni"
    return None


def shia_copy(row: dict) -> bool:
    """Copy level: a Shia library's digitisation of a book (developer, 5 Dec 2026). Never used, even for a Sunni book."""
    return any(t.startswith("Shia@") for t in tag_list(row["tags"])) or version_id(row).startswith("Shia")


def _death(row: dict) -> int:
    return int(row["date"])


def candidates(
    rows: list[dict], have: set[str], death_limit: bool = True
) -> tuple[dict[str, list[Candidate]], list[dict]]:
    """Per madhhab, the candidates in walk order (death year, then book URI), and the books left out with a reason.
    `have` holds the book URIs already in the library. Only books with a madhhab tag are reported as left out.
    `death_limit=False` (batch 4, developer 5 Dec 2026) skips the death-year rule and nothing else."""
    books: dict[str, list[dict]] = defaultdict(list)
    for row in rows:
        books[row["book"]].append(row)
    by_madhhab: dict[str, list[Candidate]] = {m: [] for m in MADHHAB_TAGS}
    left_out: list[dict] = []
    for uri in sorted(books):
        group = books[uri]
        tags = [t for row in group for t in tag_list(row["tags"])]
        if not _madhhabs_matched(tags):
            continue  # no madhhab tag: not a candidate, and not worth reporting
        title, author, death = first_part(group[0]["title_ar"]), first_part(group[0]["author_ar"]), _death(group[0])
        usable = [row for row in group if not shia_copy(row) and row["uncorrected_OCR"] != "True"]
        # The exclusion looks at the copies that are not Shia: a Shia copy's own category tag (e.g. «مصادر الحديث
        # الشيعية») must not drop a Sunni book that has a Sunni copy (its Shia copy is dropped on its own).
        non_shia_tags = [t for row in group if not shia_copy(row) for t in tag_list(row["tags"])]
        reason = None
        if uri in have:
            reason = "already in library"
        elif excluded_reason(non_shia_tags):
            reason = excluded_reason(non_shia_tags)
        elif (madhhab := madhhab_of(tags)) is None:
            reason = "several madhhabs"
        elif death_limit and death > MAX_DEATH_AH:
            reason = "died after 1349 AH"
        elif not usable:
            reason = "no usable copy (Shia or uncorrected only)"
        if reason:
            left_out.append({"book": uri, "title": title, "reason": reason})
            continue
        by_madhhab[madhhab].append(Candidate(uri, madhhab, death, title, author, usable))
    for found in by_madhhab.values():
        found.sort(key=lambda c: (c.death, c.book))
    return by_madhhab, left_out
