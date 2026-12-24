"""Write khattabi.json: al-Khattabi's explanation of each of the 99 names, cut by code from «شأن الدعاء».

Source: the OpenITI text of the book, pinned to a commit and a SHA-256. Only OpenITI's markup (page and milestone
marks, line prefixes), the modern editor's footnote numbers and his hadith numbers are removed. No word is changed,
added or dropped, and nothing is shortened.

khattabi.json is not imported. An explanation ships only when khattabi-reviewed.json holds its name_slug with the
SHA-256 of the exact text that was approved: it is then written to the `notes` of tirmidhi.json, the file the server
imports. Run from the repo root, after extract_tirmidhi.py:

    python3 -I apps/api/database/data/names/extract_khattabi.py <path to the downloaded book>
"""

import hashlib
import json
import re
import sys
from pathlib import Path

COMMIT = "02600631553b1f5b9ba6c7d61cc679cbf45062b5"
URL = (
    f"https://raw.githubusercontent.com/OpenITI/0400AH/{COMMIT}/data/0388AbuSulaymanKhattabi/"
    "0388AbuSulaymanKhattabi.ShanDuca/0388AbuSulaymanKhattabi.ShanDuca.Shamela0095700-ara1"
)
SHA256 = "96a8432d17a214a7d553de81f98ebee80dd636c97a0480dbcad675619d59e355"
HERE = Path(__file__).parent
LIST = HERE / "tirmidhi.json"
OUT = HERE / "khattabi.json"
REVIEWED = HERE / "khattabi-reviewed.json"

ENTRY = re.compile(r"^### \| \d+ [-\d ms]*$")
PAGE = re.compile(r"PageV\d+P\d+")
# Milestones, footnote numbers such as (3) or (*), and the editor's hadith numbers such as [19].
MARKUP = re.compile(r"\s*(?:\bms\d+\b|\((?:\d{1,2}|\*)\)|\[\d+\])")
MARKS = re.compile("[\u064b-\u0652\u0670\u200f\"]")
# The words that close the section after the last name.
CLOSING = "فهذا تفسير الأسماء"


def bare(text: str) -> str:
    """Letters only, with hamza carriers folded, to match a name with its entry. Never stored."""
    return MARKS.sub("", text).translate(str.maketrans("أإآؤئى", "اااويي")).replace("ء", "").replace("وو", "و").strip()


def paragraphs(lines: list[str]) -> list[str]:
    out: list[str] = []
    page_broke = False
    for line in lines:
        assert line.startswith(("# ", "~~")), line
        text = " ".join(MARKUP.sub("", PAGE.sub("", line[2:])).split())
        # A page break also starts a «# » line; the paragraph goes on unless its last sentence had ended.
        joins = line.startswith("~~") or (page_broke and out and not re.search(r"[.؟!]$", out[-1]))
        if joins and out:
            out[-1] = f"{out[-1]} {text}".strip()
        elif text:
            out.append(text)
        page_broke = bool(PAGE.search(line)) and line.rstrip().endswith(PAGE.search(line).group())
    return [p for p in out if p]


def entries(book: str) -> list[tuple[bool, list[str]]]:
    """Each entry's paragraphs, and whether the book explains two names in it («### | 21 - 22 - »)."""
    lines = book.splitlines()
    heads = [i for i, line in enumerate(lines) if ENTRY.match(line)]
    found = []
    for n, head in enumerate(heads):
        end = next(i for i in range(head + 1, len(lines)) if lines[i].startswith("###"))
        body = lines[head + 1:end]
        if n == len(heads) - 1:
            body = body[:next(i for i, line in enumerate(body) if CLOSING in line)]
        paired = len(re.findall(r"\d+ -", re.sub(r"ms\d+ ", "", lines[head]))) == 2
        found.append((paired, paragraphs(body)))
    return found


def words(text: str) -> list[str]:
    return re.sub(r"[#~]", " ", MARKUP.sub("", PAGE.sub("", text))).split()


def main() -> None:
    raw = Path(sys.argv[1]).read_bytes()
    assert hashlib.sha256(raw).hexdigest() == SHA256, "the book changed"
    book = raw.decode("utf-8")
    data = json.loads(LIST.read_text(encoding="utf-8"))
    source_words = " ".join(words(book))

    # An entry opens with its name or its pair of names: «القابض الباسط: …».
    by_name: dict[str, str] = {}
    for paired, body in entries(book):
        text = "\n".join(body)
        for paragraph in body:
            assert " ".join(paragraph.split()) in source_words, paragraph[:60]
        opening = re.sub(r"[^\w ]", " ", bare(text[:80])).split()
        for name in data["names"]:
            key = bare(name["name_ar"]).split()
            if any(opening[at:at + len(key)] == key for at in range(2 if paired else 1)):
                assert name["name_slug"] not in by_name, name["name_ar"]
                by_name[name["name_slug"]] = text

    missing = [n["name_ar"] for n in data["names"] if n["name_slug"] not in by_name]
    assert not missing, missing

    meanings = [
        {"name_slug": n["name_slug"], "name_ar": n["name_ar"], "sha256": hashlib.sha256(by_name[n["name_slug"]].encode()).hexdigest(), "text_ar": by_name[n["name_slug"]]}
        for n in data["names"]
    ]
    OUT.write_text(json.dumps({"source_url": URL, "source_sha256": SHA256, "meanings": meanings}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    approved = json.loads(REVIEWED.read_text(encoding="utf-8"))
    ships = [m for m in meanings if approved.get(m["name_slug"]) == m["sha256"]]
    assert len(ships) == len(approved), "an approved text changed: review it again"
    data.pop("notes", None)
    if ships:
        data["notes"] = [
            {
                "name_slug": m["name_slug"],
                "kind": "meaning",
                "text_ar": m["text_ar"],
                "source_type": "book",
                "source_name": "أبو سليمان الخطابي، «شأن الدعاء»",
                "source_reference": None,
                "source_url": URL,
                "review_status": "reviewed",
            }
            for m in ships
        ]
    LIST.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{len(meanings)} explanations cut, {len(ships)} approved and written to {LIST.name}")


if __name__ == "__main__":
    main()
