"""The search branches: every madhhab is always searched, plus fatwas. Each maps to the labels that pick its passages."""

BRANCHES = {
    "hanafi": {"madhhab": "hanafi"},
    "maliki": {"madhhab": "maliki"},
    "shafii": {"madhhab": "shafii"},
    "hanbali": {"madhhab": "hanbali"},
    "fatwas": {"source_type": "fatwa"},
}

# Fast mode (ADR 0114): one run over the passages of every selected source, not one per madhhab. It has no labels of
# its own; its kept quotes are split back by madhhab afterwards (core/fast_split.py).
FAST = "fast"


def labels_of(branch: str) -> dict[str, str]:
    """The labels a branch's passages must carry: none for the fast run, which spans every selected source."""
    return {} if branch == FAST else BRANCHES[branch]


def branch_of(passage) -> str:
    """The branch a passage belongs to: its madhhab for a book, «fatwas» for a fatwa."""
    for name, labels in BRANCHES.items():
        if all(getattr(passage, k) == v for k, v in labels.items()):
            return name
    raise ValueError(f"passage {passage.id} belongs to no branch")
