"""Loads an evaluation set (evalset.json or heldout.json). With `strict`, confirmed pages a labeller marked as
unsure are left out, so every score can be reported both ways."""

import json
from pathlib import Path


def load_evalset(path: Path, strict: bool = False) -> list[dict]:
    cases = json.loads(path.read_text(encoding="utf-8"))
    if strict:
        for case in cases:
            case["expected"] = {m: [e for e in exp if not e.get("unsure")] for m, exp in case["expected"].items()}
    return cases
