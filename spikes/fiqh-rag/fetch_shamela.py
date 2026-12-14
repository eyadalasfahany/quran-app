"""Downloads the five Shamela category folders the library uses (core/shamela_books.py CATEGORIES) from Hugging Face
`AuthenticIlm/Shamela4_Full_DB` at the pinned commit into data/shamela/ (git-ignored). No key needed. Each book's files
are checked against its manifest's sha256 when the loader reads it (core/shamela_loader.py).

    uv run python fetch_shamela.py
"""

from huggingface_hub import snapshot_download

from core.config import ROOT
from core.shamela_books import CATEGORIES, PINNED

REPO = "AuthenticIlm/Shamela4_Full_DB"

if __name__ == "__main__":
    path = snapshot_download(
        REPO,
        repo_type="dataset",
        revision=PINNED,
        local_dir=ROOT / "data" / "shamela",
        allow_patterns=[f"{category}/*" for category in CATEGORIES],
    )
    books = sum(1 for c in CATEGORIES for p in (ROOT / "data" / "shamela" / c).iterdir() if p.is_dir())
    print(f"{REPO}@{PINNED[:10]}: {books} books in {path}")
