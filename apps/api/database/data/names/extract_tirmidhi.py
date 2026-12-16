"""Write tirmidhi.json: the 99 names cut by code from Sunan al-Tirmidhi 3507.

Source: the pinned fawazahmed0 hadith-api edition the app already ships
(apps/api/config/hadith.php). Each name_ar is an exact slice of the hadith
text; nothing is typed by hand or rewritten. Run from the repo root:

    python3 -I apps/api/database/data/names/extract_tirmidhi.py
"""

import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[5]
EDITION = ROOT / "apps/api/storage/app/private/sources/hadith/df57907be35291c91ad6a6691180e22ca9920784/editions/ara-tirmidhi.json"
EDITION_SHA256 = "408028cd56329ed78edbe3ad443beb96b58e16c3e5bd49f9bc7b0eac77c8820f"
HADITH = "3507"
OUT = Path(__file__).with_name("tirmidhi.json")

MARKS = re.compile("[ً-ْٰ‏\"]")
# Bare-letter anchors (escaped so no editor or shell can alter them).
JANNA = "الجنة"  # the word before «هو الله الذي لا إله إلا هو»
ALLAH = "الله"
MULK_HEAD = "مالك"  # مالك الملك: 2 words
DHU = "ذو"  # ذو الجلال والإكرام: 3 words


def bare(word: str) -> str:
    return MARKS.sub("", word)


def names(text: str) -> list[str]:
    words = text.split(" ")
    start = next(i for i, w in enumerate(words) if bare(w) == JANNA) + 1
    end = next(i for i, w in enumerate(words) if i > start and bare(w) == "")
    seg = words[start:end]
    # seg = هو الله الذي لا إله إلا هو <98 names>
    assert bare(seg[1]) == ALLAH and bare(seg[0]) == bare(seg[6])
    out, i, rest = [seg[1]], 0, seg[7:]
    while i < len(rest):
        size = 2 if bare(rest[i]) == MULK_HEAD else 3 if bare(rest[i]) == DHU else 1
        out.append(" ".join(rest[i:i + size]))
        i += size
    return out


def main() -> None:
    raw = EDITION.read_bytes()
    assert hashlib.sha256(raw).hexdigest() == EDITION_SHA256, "edition changed"
    text = next(h["text"] for h in json.loads(raw)["hadiths"] if str(h["hadithnumber"]).split(".")[0] == HADITH)
    found = names(text)
    assert len(found) == 99, len(found)
    assert len(set(found)) == 99
    assert all(n in text for n in found)  # every name is a slice of the source, byte for byte
    data = {
        "schema_version": 1,
        "list_slug": "tirmidhi",
        "source_version": "tirmidhi-2026-12-15",
        "list": {
            "title_ar": "أسماء الله الحسنى",
            "source_label_ar": "القائمة: سنن الترمذي، الحديث ٣٥٠٧",
            "attribution_ar": None,
            "attribution_en": None,
            "edition_reference": "Sunan al-Tirmidhi, hadith 3507 (book 48, hadith 138); text from fawazahmed0/hadith-api ara-tirmidhi.json @ df57907be35291c91ad6a6691180e22ca9920784",
        },
        "names": [{"position": i, "name_slug": f"name-{i:02d}", "name_ar": n} for i, n in enumerate(found, 1)],
    }
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"wrote {OUT.name}: {len(found)} names, first {found[0]}, last {found[-1]}")


if __name__ == "__main__":
    main()
