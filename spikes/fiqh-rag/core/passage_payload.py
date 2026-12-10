"""Passage ↔ Qdrant payload. The payload holds every Passage field plus `row`; extra keys are dropped on the way back."""

from dataclasses import asdict, fields

from core.dalil_flag import DALIL_FLAG, has_dalil_sign
from core.passage import Passage

_FIELDS = {f.name for f in fields(Passage)}


def passage_from_payload(payload: dict) -> Passage:
    """A Passage from a Qdrant payload. Unknown keys (such as `row`) are ignored; missing optional fields stay default."""
    return Passage(**{k: v for k, v in payload.items() if k in _FIELDS})


def payload_from_passage(passage: Passage, row: int) -> dict:
    """Every field, the row, and the dalil flag (ADR 0114), so a new collection is flagged as it is loaded."""
    return {**asdict(passage), "row": int(row), DALIL_FLAG: has_dalil_sign(passage.text)}
