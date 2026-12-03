"""Step 3: draft the evaluation set by plain keyword matching (no model involved, so it can't favour the system).

Writes evalset.draft.json; once the developer has confirmed the pages, `--confirm` writes evalset.json.
Expected answers are book pages (volume, page), not passage ids, so they survive re-chunking.
"""

import json
import re
import sys

from core.config import PASSAGES_FILE, ROOT
from core.normalize import normalize_ar
from core.passage import Passage

QUESTIONS = {
    "هل أكل لحم الإبل ينقض الوضوء؟": r"لحم (الابل|الجزور)|لحوم الابل",
    "هل لمس المرأة ينقض الوضوء؟": r"(لمس|مس|ملامسه) (المراه|النساء|امراته)|المباشره الفاحشه|الملامسه",
    "هل النوم ينقض الوضوء؟": r"النوم (ينقض|حدث)|نقض الوضوء بالنوم|من نام",
    "هل مس الذكر ينقض الوضوء؟": r"مس الذكر|مس ذكره",
    "هل خروج الدم من غير السبيلين ينقض الوضوء؟": r"الرعاف|الحجامه|الدم السائل|القيء",
}
PER_BOOK = 3
# Developer-confirmed additions (2 Dec 2026): keyword matching missed these
ADDITIONS = {
    ("هل أكل لحم الإبل ينقض الوضوء؟", "maliki"): [
        {"volume": 1, "page": 114, "id": "mudawwana-1.113-1"}
    ],  # «لا يتوضأ من شيء من الطعام… واللحم»
    ("هل النوم ينقض الوضوء؟", "shafii"): [
        {"volume": 2, "page": 15, "id": "majmu-2.14-1"}
    ],  # found by the baseline search, confirmed
    ("هل لمس المرأة ينقض الوضوء؟", "shafii"): [
        {"volume": 2, "page": 23, "id": "majmu-2.22-1"},
        {"volume": 2, "page": 24, "id": "majmu-2.22-1"},
    ],  # «وأما لمس النساء فإنه ينقض الوضوء…» (matn) and its continuation; confirmed 3 Dec 2026
}

if __name__ == "__main__":
    books = [
        p
        for p in Passage.read_jsonl(PASSAGES_FILE)
        if p.source_type == "book" and p.chapter in ("كتاب الطهارة", "كتاب الوضوء")
    ]
    draft = []
    for question, pattern in QUESTIONS.items():
        print(f"\n■ {question}")
        expected = {}
        for madhhab in ("hanafi", "maliki", "shafii", "hanbali"):
            hits = sorted(
                ((len(re.findall(pattern, normalize_ar(p.text))), p) for p in books if p.madhhab == madhhab),
                key=lambda h: -h[0],
            )
            top = [p for n, p in hits[:PER_BOOK] if n]
            expected[madhhab] = [{"volume": p.volume, "page": p.page_start, "id": p.id} for p in top]
            for p in top:
                norm = normalize_ar(p.text)
                found = re.findall(f"(?:{pattern})", norm)
                m = re.search(pattern, norm)
                snippet = norm[max(0, m.start() - 40) : m.end() + 40].replace("\n", " ")
                print(f"  {madhhab:8} {p.id:16} vol {p.volume} p {p.page_start:<4} {p.title[:50]}")
                print(f"           {len(found)} match(es) · …{snippet}…")
        for (q, m), extra in ADDITIONS.items():
            if q == question:
                expected[m] += [e for e in extra if e not in expected[m]]
        draft.append({"question": question, "expected": expected})
    name = (
        "evalset.json" if "--confirm" in sys.argv else "evalset.draft.json"
    )  # --confirm after the developer checked it
    (ROOT / name).write_text(json.dumps(draft, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"\n→ {name}")
