import json
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

import qwa_trial

TEMPLATE = {"surah": 112, "tool_version": "x", "audio": {"file": "112.mp3", "bytes": 1, "sha256": "s", "duration_ms": 9000},
            "source": "aligner", "basmala_recited": True, "anchors": {"held_out_refs": []},
            "ayahs": [{"ayah": 1, "start_ms": 0, "end_ms": 1}],
            "words": [{"surah": 112, "ayah": 1, "position": 1, "word": "بسم", "basmala": True, "start_ms": 0, "end_ms": 400},
                      {"surah": 112, "ayah": 1, "position": 5, "word": "قل", "start_ms": 1, "end_ms": 2},
                      {"surah": 112, "ayah": 1, "position": 6, "word": "هو", "start_ms": 2, "end_ms": 3},
                      {"surah": 112, "ayah": 2, "position": 1, "word": "الله", "start_ms": 3, "end_ms": 4}]}


def test_repeats_carry_occurrence_and_spans_follow_first_words():
    qwa = {"1": [[5, 1000, 1400, 0.9], [6, 1400, 1800, 0.8], [5, 2000, 2300, 0.7], [6, 2300, 2600, 0.7]],
           "2": [[1, 3000, 3500, 0.9]]}
    doc = qwa_trial.to_aligned(qwa, TEMPLATE)
    spoken = [w for w in doc["words"] if not w.get("basmala")]
    assert [w.get("occurrence") for w in spoken] == [1, 1, 2, 2, None]
    assert doc["words"][0]["basmala"] and doc["anchors"] == {"held_out_refs": []}
    assert doc["ayahs"] == [{"ayah": 1, "start_ms": 1000, "end_ms": 3000, "source": "aligner"},
                            {"ayah": 2, "start_ms": 3000, "end_ms": 9000, "source": "aligner"}]
    assert doc["trial"]["repeated_words"] == 2 and doc["trial"]["numbering_mismatch"] == [1]  # 6 words vs our 2


def test_cli_without_template(tmp_path):
    (tmp_path / "q.json").write_text(json.dumps({"1": [[1, 10, 20, 0.5]]}))
    manifest = {"moshafs": [{"files": [{"surah": 112, "bytes": 5, "sha256": "h", "duration_ms": 100}]}]}
    (tmp_path / "m.json").write_text(json.dumps(manifest))
    script = Path(qwa_trial.__file__)
    subprocess.run([sys.executable, str(script), "--qwa", str(tmp_path / "q.json"), "--manifest", str(tmp_path / "m.json"),
                    "--surah", "112", "--out", str(tmp_path / "o.json")], check=True, capture_output=True)
    doc = json.loads((tmp_path / "o.json").read_text())
    assert doc["audio"]["sha256"] == "h" and doc["words"][0]["start_ms"] == 10
