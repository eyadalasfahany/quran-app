"""The final shown quotes of every branch, numbered once for the whole answer: [(number, branch, claim)].
The summary, its checks and the printed answer all use this one numbering."""

from core.branches import BRANCHES
from core.claim import Claim

LABELS = {"hanafi": "الحنفية", "maliki": "المالكية", "shafii": "الشافعية", "hanbali": "الحنابلة", "fatwas": "فتوى"}
SOURCE = {b: ("فتوى" if b == "fatwas" else f"من كتب {name}") for b, name in LABELS.items()}  # where a quote comes from


def numbered_quotes(branches: dict) -> list[tuple[int, str, Claim]]:
    out: list[tuple[int, str, Claim]] = []
    for b in BRANCHES:
        for claim in branches.get(b, {}).get("kept", []):
            out.append((len(out) + 1, b, claim))
    return out


def as_text(numbered: list[tuple[int, str, Claim]], only: set[int] | None = None) -> str:
    return "\n\n".join(f"[{n}] ({SOURCE[b]}) {c.quote}" for n, b, c in numbered if only is None or n in only)
