"""The library loader: word ids (unknown words -1), per-passage word ranges, and reading a text back by its line offset.
Placeholder passages in a temporary file."""

import json

from core.library_passages import LibraryPassages
from core.word_vocabulary import WordVocabulary


def test_load_keeps_word_ranges_unknown_words_and_offsets(tmp_path):
    path = tmp_path / "passages.jsonl"
    records = [
        {"id": "p1", "book": "FIXTURE book 1", "text": "سعفص قرشت"},
        {"id": "p2", "text": "قرشت غيرمعروف"},
    ]
    path.write_text("\n".join(json.dumps(r, ensure_ascii=False) for r in records) + "\n", encoding="utf-8")
    vocab = WordVocabulary()
    vocab.id_of("سعفص", add=True)
    vocab.id_of("قرشت", add=True)
    lib = LibraryPassages.load(path, vocab)
    assert len(lib) == 2 and lib.passage_ids == ["p1", "p2"] and lib.books == ["FIXTURE book 1", ""]
    assert list(lib.words(0)) == [0, 1]
    assert list(lib.words(1)) == [1, -1]
    with path.open("rb") as f:
        assert lib.text(f, 1) == "قرشت غيرمعروف"
        assert lib.text(f, 0) == "سعفص قرشت"


def test_a_limit_loads_only_the_first_passages(tmp_path):
    path = tmp_path / "passages.jsonl"
    path.write_text('{"id": "a", "text": "x"}\n{"id": "b", "text": "y"}\n', encoding="utf-8")
    assert LibraryPassages.load(path, WordVocabulary(), limit=1).passage_ids == ["a"]


def test_a_seeded_sample_keeps_the_same_passages_in_stream_order(tmp_path):
    path = tmp_path / "passages.jsonl"
    lines = [{"id": f"p{i}", "text": f"FIXTURE word {i}"} for i in range(50)]
    path.write_text("\n".join(json.dumps(r, ensure_ascii=False) for r in lines) + "\n", encoding="utf-8")
    a = LibraryPassages.load(path, WordVocabulary(), sample=5, seed=11)
    b = LibraryPassages.load(path, WordVocabulary(), sample=5, seed=11)
    assert a.passage_ids == b.passage_ids and len(a) == 5
    assert a.total_passages == 50 and (a.sample_size, a.seed) == (5, 11)
    numbers = [int(pid[1:]) for pid in a.passage_ids]
    assert numbers == sorted(numbers)
    with path.open("rb") as f:
        assert a.text(f, 0) == f"FIXTURE word {numbers[0]}"


def test_a_sample_larger_than_the_file_keeps_every_passage(tmp_path):
    path = tmp_path / "passages.jsonl"
    path.write_text('{"id": "a", "text": "x"}\n{"id": "b", "text": "y"}\n', encoding="utf-8")
    lib = LibraryPassages.load(path, WordVocabulary(), sample=10, seed=1)
    assert lib.passage_ids == ["a", "b"] and lib.total_passages == 2
