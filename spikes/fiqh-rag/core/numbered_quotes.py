"""The final shown quotes of every branch, numbered once for the whole answer: [(number, branch, claim)].
The summary, its checks and the printed answer all use this one numbering."""

from core.branches import BRANCHES
from core.claim import Claim
from core.quote_before import key_of

LABELS = {"hanafi": "الحنفية", "maliki": "المالكية", "shafii": "الشافعية", "hanbali": "الحنابلة", "fatwas": "فتوى"}
SOURCE = {b: ("فتوى" if b == "fatwas" else f"من كتب {name}") for b, name in LABELS.items()}  # where a quote comes from


def numbered_quotes(branches: dict) -> list[tuple[int, str, Claim]]:
    out: list[tuple[int, str, Claim]] = []
    for b in BRANCHES:
        for claim in branches.get(b, {}).get("kept", []):
            out.append((len(out) + 1, b, claim))
    return out


BEFORE = "قبله (للسياق فقط، ليس من النص)"  # the label of the sentence before a fast quote (core/quote_before.py)
QUOTE = "النص"


def as_text(
    numbered: list[tuple[int, str, Claim]],
    only: set[int] | None = None,
    books: dict[int, str] | None = None,
    before: dict[int, str] | None = None,
) -> str:
    """The quotes as the summary writer and judge read them. `books` (fast mode, ADR 0114) adds each quote's book or
    mufti after its source, so a sentence can name where it comes from; `before` (fast mode) adds the sentence before
    a quote, labelled as context, so the reader of the quote knows who is speaking."""

    def source(n: int, b: str) -> str:
        return SOURCE[b] if not books or not books.get(n) else f"{SOURCE[b]}، {books[n]}"

    def body(n: int, c: Claim) -> str:
        return f"{BEFORE}: {before[n]}\n{QUOTE}: {c.quote}" if before and before.get(n) else c.quote

    return "\n\n".join(f"[{n}] ({source(n, b)}) {body(n, c)}" for n, b, c in numbered if only is None or n in only)


def befores_of(numbered: list[tuple[int, str, Claim]], branches: dict) -> dict[int, str]:
    """Each numbered quote's sentence before it, where its branch result has one (fast mode, core/quote_before.py)."""
    out: dict[int, str] = {}
    for n, b, claim in numbered:
        text = branches.get(b, {}).get("before", {}).get(key_of(claim))
        if text:
            out[n] = text
    return out


def books_of(numbered: list[tuple[int, str, Claim]], branches: dict) -> dict[int, str]:
    """Each numbered quote's book title, or its mufti for a fatwa, from the passages its branch cites."""
    out: dict[int, str] = {}
    for n, b, claim in numbered:
        result = branches.get(b, {})
        cited = {**{p.id: p for p in result.get("passages", [])}, **result.get("shown", {})}
        passage = cited.get(claim.passage_id)
        if passage is not None:
            out[n] = passage.book or passage.author
    return out
