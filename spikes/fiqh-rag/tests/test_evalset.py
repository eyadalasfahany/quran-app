"""Strict mode leaves out confirmed pages a labeller marked unsure, and nothing else."""

import json

from core.evalset import load_evalset


def test_strict_drops_only_unsure_pages(tmp_path):
    path = tmp_path / "set.json"
    path.write_text(
        json.dumps(
            [{"question": "س", "expected": {"hanafi": [{"id": "a"}, {"id": "b", "unsure": True}], "maliki": []}}]
        )
    )
    assert [e["id"] for e in load_evalset(path)[0]["expected"]["hanafi"]] == ["a", "b"]
    strict = load_evalset(path, strict=True)[0]["expected"]
    assert [e["id"] for e in strict["hanafi"]] == ["a"] and strict["maliki"] == []
