"""Reads one field of an OpenITI header (the «#META# 020.BookTITLE :: …» lines before «#META#Header#End#»). Used only for
the title and author of a batch book, when the metadata CSV gives them with OpenITI's line-wrap marker «¶». It reads;
it never edits book text."""

import re

from core.openiti_loader import HEADER_END

HEADER_LINE = re.compile(r"^#META# (\S+)\s*::\s*(.*)$", re.MULTILINE)
NO_DATA = "NODATA"  # OpenITI's value for a field the header does not give


def header_value(text: str, field: str) -> str:
    """The value of one header field (e.g. «020.BookTITLE»), stripped; an empty string when absent or NODATA."""
    end = text.find(HEADER_END)
    header = text[:end] if end != -1 else ""
    for name, value in HEADER_LINE.findall(header):
        if name == field:
            return "" if value.strip() == NO_DATA else value.strip()
    return ""


DEATH_IN_NAME = re.compile(r"\(\s*(?:المتوفى\s*:|ت)\s*(\d+)\s*هـ?\s*\)")  # «(المتوفى: 794هـ)» or «(ت 794 هـ)»
TRAILING_DEATH = re.compile(r"\s*\(المتوفى[^()]*\)\s*$")  # the parenthetical a display author name drops


UNKNOWN_YEAR = 9999  # OpenITI's placeholder for a year it does not know


def _year(value: str) -> int | None:
    return int(value) if value.isdigit() and 0 < int(value) < UNKNOWN_YEAR else None


def header_death_year(text: str) -> int | None:
    """The author's death year AH as the header gives it: an AuthorDIED field (numbered 011 or 006, by export) when
    it is a year, else a «(المتوفى: N هـ)» or «(ت N هـ)» inside AuthorNAME. None when the header gives no year
    (OpenITI's 9999 placeholder included)."""
    for field in ("011.AuthorDIED", "006.AuthorDIED"):
        if (year := _year(header_value(text, field))) is not None:
            return year
    name = header_value(text, "010.AuthorNAME") or header_value(text, "001.AuthorNAME")
    found = DEATH_IN_NAME.search(name)
    return _year(found[1]) if found else None


def author_without_death(name: str) -> str:
    """A header AuthorNAME as a display name: the trailing «(المتوفى: …)» parenthetical and the surrounding spaces removed."""
    return TRAILING_DEATH.sub("", name).strip()
