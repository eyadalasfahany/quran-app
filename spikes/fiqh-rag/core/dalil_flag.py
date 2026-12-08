"""The dalil flag on each passage (ADR 0114, decision 5): whether its text carries a sign of evidence.

Code only, at build time: the same signs the evidence filter uses today (DALIL_SIGNS through `has_sign`). No model reads
the library and no evidence sentence is stored ahead of time (developer, 8 Dec 2026); at question time the picker still
copies the evidence and code checks the copy letter for letter. Fast mode searches only flagged passages.
"""

from core.dalil_finder import has_sign

DALIL_FLAG = "has_dalil_sign"


def has_dalil_sign(text: str) -> bool:
    """Whether the passage's text carries a sign of a verse, the Prophet or a Companion."""
    return has_sign(text)
