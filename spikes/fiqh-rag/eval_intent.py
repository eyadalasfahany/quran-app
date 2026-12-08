"""Scores the intent call (ADR 0114) against the labelled set in intent/: is it fiqh, is a follow-up related, and the
sections the asker named. Labels: two blind Opus readers (intent/labels_reader_*.json); an item counts for a field only
where both readers agree and neither marked that field unsure. The held-out ids (intent/split.json) are reported apart
and are never tuned on. The node is run exactly as the graph runs it (core/intent_check.py), so what is scored is what
code uses: the rewrite only when related, sections after chosen_sections.

Usage: uv run python eval_intent.py"""

import json
import time

from core.config import INTENT_MODEL, PICKER_TIMEOUT, ROOT
from core.deepinfra import is_deepinfra
from core.intent_check import IntentCheck, chosen_sections
from core.limiter import CountingLimiter
from nv import chat

DIR = ROOT / "intent"


def agreed(readers: list[dict], field: str):
    values = [r[field] if field != "sections" else chosen_sections(r[field]) for r in readers]
    if any(field in r.get("unsure", []) for r in readers) or any(v != values[0] for v in values):
        return None
    return values[0]


if __name__ == "__main__":
    items = json.loads((DIR / "items.json").read_text(encoding="utf-8"))
    readers = [json.loads(p.read_text(encoding="utf-8")) for p in sorted(DIR.glob("labels_reader_*.json"))]
    by_id = [{r["id"]: r for r in reader} for reader in readers]
    held = set(json.loads((DIR / "split.json").read_text(encoding="utf-8"))["heldout"])
    kwargs = {"timeout": PICKER_TIMEOUT} if is_deepinfra(INTENT_MODEL) else {}
    node = IntentCheck(chat(model=INTENT_MODEL, max_tokens=600, **kwargs))
    started, rows = time.time(), []
    for item in items:
        out = node.check({"question": item["question"], "history": item["history"]})
        got = {
            "is_fiqh": "out_of_scope" not in out,
            "related": bool(out.get("related")),
            "sections": out.get("sections"),
            "rewrite": out.get("condensed_question"),
        }
        want = {f: agreed([b[item["id"]] for b in by_id], f) for f in ("is_fiqh", "related", "sections")}
        rows.append({"id": item["id"], "heldout": item["id"] in held, "got": got, "want": want, "failed": out == {}})
    (DIR / "results.json").write_text(json.dumps(rows, ensure_ascii=False, indent=1), encoding="utf-8")
    for part, keep in (("dev", False), ("held-out", True)):
        print(f"\n{part}:")
        for field in ("is_fiqh", "related", "sections"):
            # related and sections are scored only on items both readers call fiqh
            scored = [
                r
                for r in rows
                if r["heldout"] == keep
                and r["want"][field] is not None
                and (field == "is_fiqh" or r["want"]["is_fiqh"] is True)
            ]
            wrong = [r["id"] for r in scored if r["got"][field] != r["want"][field]]
            print(f"  {field:8} {len(scored) - len(wrong)}/{len(scored)} right  wrong: {wrong}")
    print(f"\ncall failures (fail open): {[r['id'] for r in rows if r['failed']]}")
    print(f"requests sent: {CountingLimiter.requests}  time: {time.time() - started:.1f}s")
