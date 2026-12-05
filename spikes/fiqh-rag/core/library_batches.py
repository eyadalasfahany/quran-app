"""The library's label batches (developer, 5 Dec 2026): each batch's books, its draft of cards, and its readers' folder.

Batch 1 is BATCH1 without the four spike books, which the developer's sets already label; its readers' picks keep their
old place and names in library-picks/. Batch 2 (BATCH2) has its own draft file and folder, library-picks/batch2/. Batch 3
(BATCH3, chosen by rule in select_library_batch.py) has its own draft file (no cards yet) and folder, library-picks/batch3/,
and no pick files until its readers pick. Batch 4 (BATCH4, every OpenITI book the rule accepts, 5 Dec 2026) has
its own draft file and folder, library-picks/batch4/, with no cards and no pick files yet. In each picks folder,
passages-at-labelling.jsonl is that batch's snapshot of the passages its readers read.
"""

from pathlib import Path

# Not core.config: it loads langchain, and library-picks/check_picks.py runs under the system python3 -I, which lacks it.
from core.book import BOOKS, Book
from core.library_books import BATCH1, BATCH2, BATCH3, BATCH4

ROOT = Path(__file__).resolve().parent.parent  # the spike root, as core/config.py
PICKS = ROOT / "library-picks"
SPIKE_KEYS = frozenset(b.key for b in BOOKS)

# name → (its books, its draft file of cards, its picks folder), in build order
LABEL_BATCHES: dict[str, tuple[tuple[Book, ...], Path, Path]] = {
    "batch1": (tuple(b for b in BATCH1 if b.key not in SPIKE_KEYS), ROOT / "library_labels.draft.json", PICKS),
    "batch2": (BATCH2, ROOT / "library_labels.batch2.draft.json", PICKS / "batch2"),
    "batch3": (BATCH3, ROOT / "library_labels.batch3.draft.json", PICKS / "batch3"),
    "batch4": (BATCH4, ROOT / "library_labels.batch4.draft.json", PICKS / "batch4"),
}


def book_key(passage_id: str) -> str:
    """The book a passage belongs to: the id's prefix before the first «-» (e.g. «mabsut» in «mabsut-1.66-1»)."""
    return passage_id.split("-")[0]
