"""build_index streams: each embedded batch is upserted at once, row numbers are the passages' positions, and a refused
passage is left out. A fake embedder and a temporary Qdrant folder: no network."""

import dataclasses

import build_index
from core.chunker import Chunker
from core.section import Section
from core.vector_index import VectorIndex

PLACEHOLDER = "نص تجريبي — ليس حكمًا."


class FakeEmbedder:
    def __init__(self, refuse: int):
        self.refuse, self.calls = refuse, 0

    def embed_documents_or_none(self, texts):
        out = []
        for _ in texts:
            out.append(None if self.calls == self.refuse else [1.0, float(self.calls + 1), 0.5])
            self.calls += 1
        return out


def test_batches_are_upserted_with_their_rows_and_refusals_left_out(tmp_path, monkeypatch):
    s = Section(
        key="t", source_type="book", madhhab="hanafi", source="test", book="كتاب", author="مؤلف", chapter="باب",
        text=PLACEHOLDER + "\n", raw_file="f.txt", url="u", page_chars=100, raw_start=0,
    )  # fmt: skip
    one = Chunker().passages(s)[0]
    passages = [dataclasses.replace(one, id=f"t-1.1-{i}") for i in range(5)]
    monkeypatch.setattr(build_index, "EMBEDDER", FakeEmbedder(refuse=2))
    monkeypatch.setattr(build_index, "EMBED_BATCH", 2)
    index = VectorIndex(tmp_path / "q")
    added, dims = build_index.index_all(passages, index)
    assert (added, dims) == (4, 3)
    index.close()  # the search reads the built folder
    rows = sorted(r for r, _ in index.search([1.0, 0.0, 0.0], 10))
    assert rows == [0, 1, 3, 4]
