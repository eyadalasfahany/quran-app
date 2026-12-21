"""Which Itqan ayahs go in the confirmed file (ADR 0124; plan step 5). Pure functions, no torch.

An ayah is confirmed when Itqan's slots and the aligner's words agree (`agrees`). `write` saves the list in the
format `itqan_published --confirmed` reads.
"""

import json
from pathlib import Path

SCHEMA = 1


def _doubtful(index: int, slot) -> bool:
    """Itqan could not place this slot (a null or a wrong label): its position must be index + 1 to be trusted."""
    return slot.get("position") != index + 1 or slot.get("end_position") != index + 1


def agrees(slots, segments, tolerance_ms=1000) -> bool:
    """True when the aligner's words match Itqan's slots: same count, positions 1..N in order, and every checked
    start within the tolerance. Checked: each doubtful slot and its neighbours, excluding the first word (its start is
    the ayah's start). Correctly labelled words are already placed by Itqan, and the aligner differs by over 1 s on
    about 2 % of words beside a pause, so checking them all would reject long ayahs for no fault. With no doubtful
    slot, every word after the first is checked."""
    if not slots or not segments or len(slots) != len(segments):
        return False
    if [segment[0] for segment in segments] != list(range(1, len(segments) + 1)):
        return False
    doubtful = [i for i, slot in enumerate(slots) if _doubtful(i, slot)]
    if doubtful:
        checked = {j for i in doubtful for j in (i - 1, i, i + 1) if 0 <= j < len(slots)}
    else:
        checked = set(range(len(slots)))
    checked.discard(0)
    return all(abs(slots[i]["start_ms"] - segments[i][1]) <= tolerance_ms for i in sorted(checked))


def write(path, recitation_id, ayahs, tails) -> None:
    """Write the confirmed file: ayahs ("S:A") sorted by surah then ayah, unique; tails (surahs) sorted, unique."""
    keys = sorted({tuple(int(part) for part in key.split(":")) for key in ayahs})
    doc = {"schema": SCHEMA, "recitation_id": recitation_id,
           "ayahs": [f"{surah}:{ayah}" for surah, ayah in keys], "tails": sorted(set(tails))}
    Path(path).write_text(json.dumps(doc, indent=1) + "\n", encoding="utf-8", newline="\n")
