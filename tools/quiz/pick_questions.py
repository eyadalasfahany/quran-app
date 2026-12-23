"""Pick the quiz's 1,000 questions from the pinned «المعلمة» bank (Dorar, ADR 0140) and write their keys.

    python tools/quiz/pick_questions.py path/to/database.json

Only keys are written (`<topic>/<level>/<id>`: an id alone restarts in every topic and level). This repository is public, so the question text is never committed. The API importer reads the text,
byte for byte, from the same pinned file. The pick is not a content review (developer, 23 Dec 2026): it takes questions
evenly from each category's topics and levels and skips only rows that cannot work in the app.
"""

import hashlib
import json
import re
import sys
from collections import Counter
from itertools import zip_longest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "apps/api/database/data/quiz/selection.json"
COMMIT = "79444fec75af518e4d531b6b9ebd371d8057b776"
SHA256 = "3e0318c8ae9fcb53dcdb841325457a97ebe6dd72a87fc7fe63df0ce4d3ddd335"

# slug -> (Arabic name, how many to take, the bank's sections; None = every section of `tafseer`)
CATEGORIES = {
    "tafsir": ("التفسير", 250, None),
    "hadith": ("الحديث", 130, [f"hadith0{n}" for n in range(1, 8)]),
    "iman": ("أركان الإيمان", 110, ["eman", "e-mlaeka", "e-book", "e-anbya", "akhir", "e-kader"]),
    "tawhid": ("التوحيد والسنة", 90, ["t-rab", "t-olhia", "t-name", "shirk", "e-nawagid", "sonah", "bida"]),
    "purity-prayer": ("الطهارة والصلاة", 70, ["tahara", "salah"]),
    "zakat-fasting-hajj": ("الزكاة والصيام والحج", 100, ["zakah", "siam", "hajj"]),
    "family": ("فقه الأسرة", 50, ["figh-nikah", "figh-talag", "figh-iela", "ridaa", "idah"]),
    "dealings": (
        "المعاملات والآداب",
        50,
        ["figh-zina", "figh-atema", "figh-said", "e-nozor", "wagf", "wasaya", "hibat"],
    ),
    "seerah": ("السيرة والخلفاء الراشدون", 70, ["sirah", "kholfa"]),
    "history": ("التاريخ الإسلامي", 80, ["amwi", "abasi", "mamalik", "osmany", "moasir"]),
}
SHARE = {1: 40, 2: 40, 3: 20}  # percent of a category per level: easy, medium, hard

MARKS = re.compile("[\u064b-\u0652\u0670\u0640]")


def plain(text: str) -> str:
    """Text without vowel marks and extra spaces, for comparison only. Never stored."""
    return re.sub(r"\s+", " ", MARKS.sub("", text)).strip()


def broken(question: dict) -> str | None:
    """Why a row cannot work in the app, or None."""
    answers = question["answers"]
    texts = [plain(a["answer"] or "") for a in answers]
    if not plain(question["q"] or "") or not all(texts):
        return "empty field"
    if len(answers) != 3 or sum(a["t"] for a in answers) != 1:
        return "not three options with one right answer"
    if len(set(texts)) != len(texts):
        return "repeated option"
    return None


def read_bank(path: Path) -> list[dict]:
    raw = path.read_bytes()
    found = hashlib.sha256(raw).hexdigest()
    if found != SHA256:
        sys.exit(f"{path}: sha256 {found} is not the pinned {SHA256}")
    rows = []
    for category in json.loads(raw)["mainCategories"]:
        for topic in category["topics"]:
            for name, questions in topic["levelsData"].items():
                level = int(name.removeprefix("level"))
                for q in questions:
                    key = f"{topic['slug']}/{level}/{q['id']}"
                    rows.append({**q, "bank": category["englishName"], "topic": topic["slug"], "level": level, "key": key})
    return rows


def pick(rows: list[dict], skipped: Counter) -> list[dict]:
    good, seen = [], set()
    for row in rows:
        reason = broken(row)
        same = (plain(row["q"] or ""), tuple(sorted(plain(a["answer"] or "") for a in row["answers"])))
        if reason is None and same in seen:
            reason = "exact duplicate"
        if reason:
            skipped[reason] += 1
            continue
        seen.add(same)
        good.append(row)

    result = []
    for slug, (name, total, sections) in CATEGORIES.items():
        mine = [r for r in good if (r["bank"] == "tafseer" if sections is None else r["topic"] in sections)]
        levels = {}
        for level, percent in SHARE.items():
            by_topic: dict[str, list[str]] = {}
            for row in mine:
                if row["level"] == level:
                    by_topic.setdefault(row["topic"], []).append(row["key"])
            # One from each topic in turn, so no topic fills a category.
            turns = [k for turn in zip_longest(*by_topic.values()) for k in turn if k is not None]
            need = total * percent // 100
            if len(turns) < need:
                sys.exit(f"{slug}: level {level} has {len(turns)} questions, {need} needed")
            levels[str(level)] = turns[:need]
        result.append({"slug": slug, "name_ar": name, "levels": levels})
    return result


def main() -> None:
    skipped: Counter = Counter()
    categories = pick(read_bank(Path(sys.argv[1])), skipped)
    keys = [k for c in categories for level in c["levels"].values() for k in level]
    if len(keys) != 1000 or len(set(keys)) != 1000:
        sys.exit(f"{len(keys)} keys, {len(set(keys))} distinct; 1000 needed")
    OUT.write_text(
        json.dumps(
            {"format": 1, "commit": COMMIT, "file": "database/database.json", "sha256": SHA256, "categories": categories},
            ensure_ascii=False,
            indent=1,
        )
        + "\n",
        encoding="utf-8",
    )
    for c in categories:
        print(c["slug"], {k: len(v) for k, v in c["levels"].items()})
    print("total", len(keys), "| skipped rows in the bank:", dict(skipped))


if __name__ == "__main__":
    main()
