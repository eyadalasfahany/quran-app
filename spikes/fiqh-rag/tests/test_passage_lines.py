"""PassageLines: the library file is streamed, one passage at a time, with an optional first-N limit."""

import json

from core.passage_lines import PassageLines
from tests.link_fixtures import passage


def write(path, passages):
    lines = [json.dumps(p.__dict__, ensure_ascii=False) for p in passages]
    path.write_text(lines[0] + "\n\n" + "\n".join(lines[1:]) + "\n", encoding="utf-8")  # one blank line, too


def test_every_passage_is_read_back_and_blank_lines_are_skipped(tmp_path):
    path = tmp_path / "passages.jsonl"
    write(path, [passage("p-1", "نص أول"), passage("p-2", "نص ثان")])
    assert [p.id for p in PassageLines(path)] == ["p-1", "p-2"]
    assert [p.text for p in PassageLines(path)] == ["نص أول", "نص ثان"]


def test_the_limit_takes_the_first_n_lines_only(tmp_path):
    path = tmp_path / "passages.jsonl"
    write(path, [passage(f"p-{i}", "نص") for i in range(5)])
    assert [p.id for p in PassageLines(path, limit=2)] == ["p-0", "p-1"]
