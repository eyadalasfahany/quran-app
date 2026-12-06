"""Passage ↔ Qdrant payload. The payload holds every Passage field plus `row`; extra keys are dropped on the way back."""

from dataclasses import asdict, fields

from core.passage import Passage

_FIELDS = {f.name for f in fields(Passage)}


def passage_from_payload(payload: dict) -> Passage:
    """A Passage from a Qdrant payload. Unknown keys (such as `row`) are ignored; missing optional fields stay default."""
    return Passage(**{k: v for k, v in payload.items() if k in _FIELDS})


def payload_from_passage(passage: Passage, row: int) -> dict:
    return {**asdict(passage), "row": int(row)}
