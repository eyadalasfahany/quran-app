"""Itqan rules of the add-reciter CI helpers (ADR 0124, step 6; ADR 0077 amendment b).

Offline. The plan for Itqan gets a RaisingApi: any call to the MP3Quran API fails the test. Names and surah
numbers are placeholders; no Quran or reciter text is read or printed.
"""

import importlib.util
import json
import re
from pathlib import Path

import pytest

from recitation_align import ci
from recitation_align.ci import CiError

REPO = Path(__file__).resolve().parents[3]
REAL_DATA = REPO / "tools/mp3quran-ingest/mp3quran_ingest/itqan_recitations.json"
REAL_TANZIL = REPO / "packages/quran-text-check/data/tanzil-quran-simple-1.1.txt"
ITQAN_PY = REPO / "tools/mp3quran-ingest/mp3quran_ingest/itqan.py"
PUBLIC_BASE = "https://audio.example.test"
HAFS = ci.ITQAN_HAFS_RIWAYAH_AR
NON_HAFS = "ورش عن نافع"  # Warsh: a shipped riwayah, planned with its own key
DURI = "الدوري عن أبي عمرو"  # al-Duri: not shipped (plan N2)


class RaisingApi:
    """Stands in for the MP3Quran API. Any request is a failure: the Itqan plan never makes one."""

    def get_json(self, path, **params):
        raise AssertionError(f"itqan plan called the MP3Quran API: {path}")


def recitation(rid, surahs, *, riwayah=HAFS):
    return {
        "recitation_id": rid, "reciter_id": rid, "name_ar": f"قارئ تجريبي {rid}", "name_en": f"Fixture {rid}",
        "riwayah_ar": riwayah, "quality": "128kbps", "source_version": "1.0",
        "tracks": {str(s): {"url": f"https://storage.example.test/{rid}/{s:03d}.mp3", "bytes": 10,
                            "sha256": "a" * 64, "duration_ms": 1000} for s in surahs},
    }


def itqan_fixture():
    return {"schema": 1, "recitations": [
        recitation(11, [1, 2, 3]),
        recitation(12, [1, 4, 6]),
        recitation(15, [1, 2], riwayah=DURI),  # al-Duri: refused
        recitation(17, [1, 2], riwayah=NON_HAFS),  # Warsh: planned with riwayah "warsh"
        recitation(18, [1]),  # held (ADR 0124 decision 9) although it is listed
        recitation(99, []),  # no surahs: refused
    ]}


@pytest.fixture
def tanzil(tmp_path):
    lines = []
    for surah, sizes in {1: [10, 10], 2: [30], 3: [5, 5, 5], 4: [100], 5: [20, 20], 6: [7]}.items():
        for n, size in enumerate(sizes, start=1):
            lines.append(f"{surah}|{n}|{'x' * size}")
    path = tmp_path / "tanzil.txt"
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return path


def itqan_plan(ids, chunks, tanzil, *, data=None, done=None):
    return ci.plan(RaisingApi(), ids, chunks, manifest=None, php_source=None, tanzil_path=tanzil,
                   source="itqan", itqan_data=data if data is not None else itqan_fixture(), itqan_done=done)


def surahs_planned(result):
    return sorted(s for entry in result["chunks"] for s in entry["surahs"])


def word_level(folder, rid, surahs, source="aligner"):
    target = folder / str(rid)
    target.mkdir(parents=True, exist_ok=True)
    for s in surahs:
        (target / f"{s:03d}.json").write_text(json.dumps({"source": source, "ayahs": [], "words": []}), encoding="utf-8")


# artifact names

def test_artifact_names_never_meet_between_sources():
    assert ci.artifact_name("itqan", 11, 1) == "align-itq-11-1"
    names = {ci.artifact_name(s, 11, 1) for s in ci.SOURCES}
    assert len(names) == len(ci.SOURCES)
    assert ci.artifact_name("mp3quran", 11, 1) == "align-11-1"


def test_parse_done_artifacts_accepts_only_its_own_source():
    assert ci.parse_done_artifacts("align-itq-11-2,align-itq-11-3,", "itqan") == {"align-itq-11-2", "align-itq-11-3"}
    with pytest.raises(CiError, match="unexpected artifact"):
        ci.parse_done_artifacts("align-w2q-11-2", "itqan")
    with pytest.raises(CiError, match="unexpected artifact"):
        ci.parse_done_artifacts("align-itq-11-2", "way2quran")
    with pytest.raises(CiError, match="unexpected artifact"):
        ci.parse_done_artifacts("align-itq-11-2", "mp3quran")


def test_drop_done_chunks_for_itqan_keeps_the_missing_chunks():
    entries = [{"moshaf": 11, "chunk": 1, "surahs": [1]}, {"moshaf": 11, "chunk": 2, "surahs": [2]}]
    kept = ci.drop_done_chunks(entries, {"align-itq-11-1"}, "itqan")
    assert kept == [{"moshaf": 11, "chunk": 2, "surahs": [2]}]


# plan

def test_plan_itqan_chunks_every_listed_surah_without_network(tanzil):
    result = itqan_plan([11], 2, tanzil)
    assert result["moshafs"] == [11]
    assert surahs_planned(result) == [1, 2, 3]
    assert {entry["moshaf"] for entry in result["chunks"]} == {11}


def test_plan_itqan_plans_a_recitation_even_when_the_manifest_holds_it(tanzil):
    # The committed manifest does not decide completeness (decision 4): the plan never reads it.
    manifest = {"schema": 1, "source": "itqan", "public_base": PUBLIC_BASE, "moshafs": [
        {"moshaf_id": 11, "surah_list": [1, 2, 3], "files": [{"surah": s} for s in (1, 2, 3)]}]}
    result = ci.plan(RaisingApi(), [11], 1, manifest=manifest, php_source=None, tanzil_path=tanzil,
                     source="itqan", itqan_data=itqan_fixture(), itqan_done={})
    assert surahs_planned(result) == [1, 2, 3]


@pytest.mark.parametrize("ids, text", [
    ([999], "recitation 999 is not in the Itqan recitation data file"),
    ([18], "recitation 18 is held (ADR 0124 decision 9)"),
    ([15], "recitation 15 has a riwayah that is not shipped (ADR 0124 decision 2)"),
    ([99], "recitation 99 has no surahs"),
])
def test_plan_itqan_refuses(tanzil, ids, text):
    with pytest.raises(CiError, match=re.escape(text)):
        itqan_plan(ids, 1, tanzil)


@pytest.mark.parametrize("rid", [18, 20, 26, 29, 34])
def test_every_held_id_is_refused_even_when_absent_from_the_data(tanzil, rid):
    with pytest.raises(CiError, match=f"recitation {rid} is held"):
        itqan_plan([rid], 1, tanzil)


def test_plan_itqan_refuses_a_complete_recitation(tanzil):
    with pytest.raises(CiError, match="recitation 11 already has word-level timings for all its surahs"):
        itqan_plan([11], 1, tanzil, done={11: {1, 2, 3}})


def test_plan_itqan_plans_in_full_when_only_some_surahs_are_done(tanzil):
    result = itqan_plan([11], 3, tanzil, done={11: {1}})
    assert surahs_planned(result) == [1, 2, 3]


def test_plan_itqan_collects_every_refusal(tanzil):
    with pytest.raises(CiError) as err:
        itqan_plan([999, 15, 11, 18], 1, tanzil, done={})
    text = str(err.value)
    assert text.startswith("refused: ")
    assert "recitation 999 is not in the Itqan recitation data file" in text
    assert "recitation 15 has a riwayah that is not shipped" in text
    assert "recitation 18 is held (ADR 0124 decision 9)" in text
    assert "recitation 11" not in text


def test_plan_itqan_needs_its_data(tanzil):
    with pytest.raises(CiError, match="itqan_data is needed for itqan"):
        ci.plan(RaisingApi(), [11], 1, manifest=None, php_source=None, tanzil_path=tanzil, source="itqan")


def test_plan_refuses_an_unknown_source(tanzil):
    with pytest.raises(CiError, match="unknown source"):
        ci.plan(RaisingApi(), [11], 1, manifest=None, php_source=None, tanzil_path=tanzil, source="itqans")


def test_itqan_recitations_rejects_a_bad_schema_a_repeated_id_and_no_tracks():
    with pytest.raises(CiError, match="not schema 1"):
        ci.itqan_recitations({"schema": 2, "recitations": []})
    doubled = {"schema": 1, "recitations": [recitation(11, [1]), recitation(11, [2])]}
    with pytest.raises(CiError, match="listed twice"):
        ci.itqan_recitations(doubled)
    no_tracks = {"schema": 1, "recitations": [{"recitation_id": 11, "riwayah_ar": HAFS}]}
    with pytest.raises(CiError, match="has no tracks object"):
        ci.itqan_recitations(no_tracks)


def test_held_set_equals_the_ingest_tool_held_set():
    text = ITQAN_PY.read_text(encoding="utf-8")
    match = re.search(r"HELD_RECITATIONS\s*=\s*frozenset\(\{([0-9,\s]+)\}\)", text)
    assert match is not None
    assert frozenset(int(x) for x in match.group(1).replace("\n", " ").split(",") if x.strip()) == ci.ITQAN_HELD


def test_real_data_file_plans_every_wave_one_recitation_without_network(tanzil):
    data = json.loads(REAL_DATA.read_text(encoding="utf-8"))
    ids = sorted(int(item["recitation_id"]) for item in data["recitations"])
    assert len(ids) == 39
    result = ci.plan(RaisingApi(), ids, 2, manifest=None, php_source=None, tanzil_path=REAL_TANZIL,
                     source="itqan", itqan_data=data, itqan_done={})
    assert result["moshafs"] == ids
    assert {entry["moshaf"] for entry in result["chunks"]} == set(ids)


# word-level files

def test_word_level_surahs_counts_only_aligner_files(tmp_path):
    word_level(tmp_path, 11, [1, 2])
    (tmp_path / "11" / "003.json").write_text(json.dumps({"source": "itqan_published"}), encoding="utf-8")
    (tmp_path / "11" / "004.json").write_text("{not json", encoding="utf-8")
    assert ci.itqan_word_level_surahs(tmp_path, 11) == {1, 2}


def test_word_level_surahs_of_a_missing_folder_is_empty(tmp_path):
    assert ci.itqan_word_level_surahs(tmp_path, 12) == set()
    assert ci.itqan_word_level_surahs(None, 12) == set()


def test_ayah_level_published_files_are_not_word_level(tanzil, tmp_path):
    word_level(tmp_path, 11, [1, 2, 3], source="itqan_published")
    done = ci.itqan_word_level_surahs(tmp_path, 11)
    assert done == set()
    assert surahs_planned(itqan_plan([11], 1, tanzil, done={11: done})) == [1, 2, 3]


# manifest audio check

def dry_manifest(rid, files):
    return {"schema": 1, "source": "itqan", "public_base": PUBLIC_BASE, "moshafs": [
        {"moshaf_id": rid, "surah_list": sorted(files), "files": [
            {"surah": s, "sha256": sha, "bytes": size} for s, (sha, size) in sorted(files.items())]}]}


def test_check_manifest_passes_when_the_audio_matches():
    committed = dry_manifest(11, {1: ("a" * 64, 10), 2: ("b" * 64, 20)})
    ci.itqan_check_manifest(committed, dry_manifest(11, {1: ("a" * 64, 10)}), 11)


def test_check_manifest_refuses_a_changed_sha256_and_names_the_surah():
    committed = dry_manifest(11, {1: ("a" * 64, 10), 2: ("b" * 64, 20)})
    dry = dry_manifest(11, {1: ("a" * 64, 10), 2: ("c" * 64, 20)})
    with pytest.raises(CiError, match=r"the Itqan audio changed after it was copied: surah\(s\) \[2\]"):
        ci.itqan_check_manifest(committed, dry, 11)


def test_check_manifest_refuses_changed_bytes():
    committed = dry_manifest(11, {1: ("a" * 64, 10)})
    with pytest.raises(CiError, match=r"surah\(s\) \[1\]"):
        ci.itqan_check_manifest(committed, dry_manifest(11, {1: ("a" * 64, 11)}), 11)


def test_check_manifest_passes_for_a_surah_absent_from_the_committed_record():
    committed = dry_manifest(11, {1: ("a" * 64, 10)})
    ci.itqan_check_manifest(committed, dry_manifest(11, {1: ("a" * 64, 10), 3: ("d" * 64, 30)}), 11)
    ci.itqan_check_manifest(None, dry_manifest(11, {1: ("a" * 64, 10)}), 11)


def load_script(name):
    path = REPO / "tools/recitation-align/scripts" / f"{name}.py"
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_check_manifest_script_exit_codes(tmp_path, capsys):
    script = load_script("ci_itqan_check_manifest")
    committed = tmp_path / "committed.json"
    dry = tmp_path / "dry.json"
    committed.write_text(json.dumps(dry_manifest(11, {1: ("a" * 64, 10)})), encoding="utf-8")
    dry.write_text(json.dumps(dry_manifest(11, {1: ("a" * 64, 10)})), encoding="utf-8")
    args = ["--recitation", "11", "--dry", str(dry), "--committed", str(committed)]
    assert script.main(args) == 0
    assert "matches the committed manifest" in capsys.readouterr().out
    dry.write_text(json.dumps(dry_manifest(11, {1: ("e" * 64, 10)})), encoding="utf-8")
    assert script.main(args) == 1
    assert "::error::the Itqan audio changed" in capsys.readouterr().err
    assert script.main(["--recitation", "11", "--dry", str(dry), "--committed", str(tmp_path / "none.json")]) == 0


# plan script

def plan_args(tmp_path, tanzil, *extra, ids="11", timings=None):
    data = tmp_path / "itqan.json"
    data.write_text(json.dumps(itqan_fixture()), encoding="utf-8")
    return ["--source", "itqan", "--moshafs", ids, "--itqan-data", str(data), "--tanzil", str(tanzil),
            "--manifest", str(tmp_path / "none.json"), "--timings-root", str(timings or tmp_path / "timings"),
            *extra]


@pytest.fixture
def clean_env(monkeypatch):
    for name in ("QUALITY", "CALIBRATE", "GITHUB_OUTPUT"):
        monkeypatch.delenv(name, raising=False)


def test_ci_plan_script_itqan_quality_writes_the_output(tmp_path, tanzil, monkeypatch, clean_env):
    out = tmp_path / "gh_output"
    monkeypatch.setenv("GITHUB_OUTPUT", str(out))
    assert load_script("ci_plan").main(plan_args(tmp_path, tanzil, "--quality", "--chunks", "2")) == 0
    lines = dict(line.split("=", 1) for line in out.read_text(encoding="utf-8").splitlines())
    assert json.loads(lines["moshafs"]) == [11]
    assert sorted(s for e in json.loads(lines["chunks"]) for s in e["surahs"]) == [1, 2, 3]


def test_ci_plan_script_itqan_quality_from_the_environment_alone(tmp_path, tanzil, monkeypatch, clean_env):
    monkeypatch.setenv("QUALITY", "true")
    assert load_script("ci_plan").main(plan_args(tmp_path, tanzil)) == 0


def test_ci_plan_script_itqan_without_quality_exits_1(tmp_path, tanzil, capsys, clean_env):
    assert load_script("ci_plan").main(plan_args(tmp_path, tanzil)) == 1
    assert "::error::quality mode is required for itqan" in capsys.readouterr().err


def test_ci_plan_script_mp3quran_with_quality_exits_1(tmp_path, tanzil, capsys, clean_env):
    args = ["--source", "mp3quran", "--moshafs", "86", "--quality", "--manifest", str(tmp_path / "none.json"),
            "--tanzil", str(tanzil)]
    assert load_script("ci_plan").main(args) == 1
    assert "quality mode is for the way2quran and itqan sources only" in capsys.readouterr().err


def test_ci_plan_script_way2quran_with_quality_still_plans(tmp_path, tanzil, monkeypatch, clean_env):
    data = tmp_path / "way2quran.json"
    data.write_text(json.dumps({"schema": 1, "reciters": [
        {"reciter_id": 1, "riwayah_folder": "hafs-an-asim", "files": {"1": "001.mp3"}}]}), encoding="utf-8")
    args = ["--source", "way2quran", "--moshafs", "1", "--quality", "--data", str(data),
            "--manifest", str(tmp_path / "none.json"), "--tanzil", str(tanzil)]
    assert load_script("ci_plan").main(args) == 0


def test_ci_plan_script_itqan_calibrate_exits_1(tmp_path, tanzil, capsys, clean_env):
    code = load_script("ci_plan").main(plan_args(tmp_path, tanzil, "--quality", "--calibrate"))
    assert code == 1
    assert "calibration mode is for the way2quran source with quality mode only" in capsys.readouterr().err


def test_ci_plan_script_refuses_a_held_id_with_an_error_line(tmp_path, tanzil, capsys, clean_env):
    assert load_script("ci_plan").main(plan_args(tmp_path, tanzil, "--quality", ids="18")) == 1
    assert "::error::refused: recitation 18 is held" in capsys.readouterr().err


def test_ci_plan_script_refuses_a_complete_recitation(tmp_path, tanzil, capsys, clean_env):
    word_level(tmp_path / "timings", 11, [1, 2, 3])
    assert load_script("ci_plan").main(plan_args(tmp_path, tanzil, "--quality")) == 1
    assert "already has word-level timings for all its surahs" in capsys.readouterr().err


def test_ci_plan_script_itqan_never_builds_an_api_client(tmp_path, tanzil, monkeypatch, clean_env):
    def no_api():
        raise AssertionError("ci_plan built an MP3Quran API client for itqan")

    monkeypatch.setattr(ci, "Api", no_api)
    assert load_script("ci_plan").main(plan_args(tmp_path, tanzil, "--quality")) == 0


# merge (itqan)

def part_itqan(rid, surahs, *, listed=(1, 2, 3), public_base=PUBLIC_BASE):
    return {
        "schema": 1, "source": "itqan", "generated_at": "2026-12-19T10:00:00Z", "public_base": public_base,
        "moshafs": [{"moshaf_id": rid, "reciter_id": rid, "name_ar": "قارئ تجريبي", "name_en": "Fixture",
                     "riwayah": HAFS, "moshaf_name": HAFS, "surah_list": list(listed),
                     "files": [{"surah": s, "key": f"audio/itqan/{rid}/{s:03d}-bbbbbbbbbbbbbbbb.mp3",
                                "url": f"{PUBLIC_BASE}/audio/itqan/{rid}/{s:03d}-bbbbbbbbbbbbbbbb.mp3",
                                "bytes": 10, "sha256": "b" * 64, "duration_ms": 1000,
                                "source_url": f"https://storage.example.test/{rid}/{s:03d}.mp3",
                                "source_etag": None, "source_last_modified": None} for s in surahs]}],
    }


class Merge:
    """A handoff folder (parts, gate, aligned) for one itqan recitation, as the finalize job sees it."""

    def __init__(self, root: Path, rid: int = 11, surahs=(1, 2, 3)):
        self.root = root
        self.rid = rid
        self.parts = root / "handoff"
        self.gate = self.parts / "gate"
        self.aligned = root / "aligned"
        self.manifest = root / "manifest.json"
        self.parts.mkdir(parents=True)
        self.gate.mkdir()
        self.aligned.mkdir()
        self.write_part(1, list(surahs))
        for s in surahs:
            self.gate_record(s)

    def write_part(self, chunk, surahs):
        (self.parts / f"manifest-{self.rid}-{chunk}.json").write_text(
            json.dumps(part_itqan(self.rid, surahs)), encoding="utf-8")

    def gate_record(self, surah, verdict="pass"):
        (self.gate / f"{surah:03d}.json").write_text(json.dumps({"surah": surah, "verdict": verdict, "reasons": []}),
                                                     encoding="utf-8")

    def argv(self, *extra):
        return ["--source", "itqan", "--moshaf", str(self.rid), "--parts", str(self.parts),
                "--aligned", str(self.aligned), "--gate", str(self.gate), "--manifest", str(self.manifest), *extra]


def run_merge(argv):
    return load_script("ci_merge_manifest").main(argv)


def test_merge_itqan_creates_the_manifest_when_absent(tmp_path):
    m = Merge(tmp_path)
    assert run_merge(m.argv()) == 0
    merged = json.loads(m.manifest.read_text(encoding="utf-8"))
    assert merged["source"] == "itqan"
    assert [f["surah"] for f in merged["moshafs"][0]["files"]] == [1, 2, 3]


def test_merge_itqan_replaces_only_its_recitation(tmp_path):
    m = Merge(tmp_path)
    other = part_itqan(12, [1, 4, 6], listed=(1, 4, 6))
    committed = ci.merge_manifest(None, [other], 12, "itqan")
    m.manifest.write_text(ci.encode_manifest(committed), encoding="utf-8")
    assert run_merge(m.argv()) == 0
    after = json.loads(m.manifest.read_text(encoding="utf-8"))
    assert [r["moshaf_id"] for r in after["moshafs"]] == [11, 12]
    twelve = next(r for r in after["moshafs"] if r["moshaf_id"] == 12)
    assert twelve == committed["moshafs"][0]


def test_merge_itqan_refuses_a_missing_surah(tmp_path, capsys):
    m = Merge(tmp_path, surahs=(1, 2))
    m.parts.joinpath("manifest-11-1.json").write_text(json.dumps(part_itqan(11, [1, 2])), encoding="utf-8")
    assert run_merge(m.argv()) == 1
    assert "missing surah(s) [3]" in capsys.readouterr().err
    assert not m.manifest.exists()


def test_merge_itqan_refuses_a_surah_in_two_parts(tmp_path, capsys):
    m = Merge(tmp_path, surahs=(1, 2, 3))
    m.write_part(2, [1])
    assert run_merge(m.argv()) == 1
    assert "appears in two parts" in capsys.readouterr().err


def test_merge_itqan_refuses_a_missing_gate_record(tmp_path, capsys):
    m = Merge(tmp_path)
    (m.gate / "003.json").unlink()
    assert run_merge(m.argv()) == 1
    assert "gate record missing for surah(s) [3]; refusing a partial reciter" in capsys.readouterr().err
    assert not m.manifest.exists()


def test_merge_itqan_refuses_an_aligned_file_for_a_surah_not_listed(tmp_path, capsys):
    m = Merge(tmp_path)
    (m.aligned / "009.json").write_text("{}", encoding="utf-8")
    assert run_merge(m.argv()) == 1
    assert "surah(s) [9] that are not in the reciter's list" in capsys.readouterr().err


def test_merge_itqan_accepts_a_refused_surah_without_an_aligned_file(tmp_path):
    m = Merge(tmp_path)
    m.gate_record(2, verdict="no_highlight")
    assert run_merge(m.argv()) == 0


def test_merge_itqan_writes_nothing_when_the_content_is_unchanged(tmp_path):
    m = Merge(tmp_path)
    assert run_merge(m.argv()) == 0
    before = (m.manifest.read_bytes(), m.manifest.stat().st_mtime_ns)
    assert run_merge(m.argv()) == 0
    assert (m.manifest.read_bytes(), m.manifest.stat().st_mtime_ns) == before


@pytest.mark.parametrize("extra", [["--data", "x.json"], ["--refused", "x"]])
def test_merge_itqan_refuses_the_way2quran_options(tmp_path, extra):
    m = Merge(tmp_path)
    with pytest.raises(SystemExit) as err:
        run_merge(m.argv(*extra))
    assert err.value.code == 2


def test_merge_itqan_needs_its_gate_and_other_sources_refuse_it(tmp_path):
    m = Merge(tmp_path)
    with pytest.raises(SystemExit) as err:
        run_merge(["--source", "itqan", "--moshaf", "11", "--parts", str(m.parts), "--aligned", str(m.aligned),
                   "--manifest", str(m.manifest)])
    assert err.value.code == 2
    with pytest.raises(SystemExit) as err:
        run_merge(["--moshaf", "11", "--parts", str(m.parts), "--aligned", str(m.aligned), "--gate", str(m.gate),
                   "--manifest", str(m.manifest)])
    assert err.value.code == 2


# quality table (itqan)

def aligned_doc(surah, ayah_conf):
    words = []
    for ayah, conf in ayah_conf.items():
        words.append({"ayah": ayah, "confidence": conf, "start_ms": 0, "end_ms": 10, "basmala": False})
    return {"surah": surah, "source": "aligner", "ayahs": [{"ayah": a} for a in ayah_conf], "words": words}


def test_itqan_quality_summary_rows_and_footer(tmp_path):
    aligned, gate = tmp_path / "aligned", tmp_path / "gate"
    aligned.mkdir()
    gate.mkdir()
    (aligned / "001.json").write_text(json.dumps(aligned_doc(1, {1: 0.9, 2: 0.2})), encoding="utf-8")
    (gate / "001.json").write_text(json.dumps({"verdict": "pass", "reasons": []}), encoding="utf-8")
    (gate / "002.json").write_text(json.dumps({"verdict": "no_highlight", "reasons": ["G1", "G3"]}), encoding="utf-8")
    (gate / "003.json").write_text(json.dumps({"verdict": "unavailable", "reasons": ["G0"]}), encoding="utf-8")
    text = ci.itqan_quality_summary(aligned, gate, [1, 2, 3, 4])
    lines = text.splitlines()
    assert lines[0] == "| Surah | Verdict | Reasons | Ayahs | Words | Lowest ayah confidence | Ayahs below 0.4 |"
    assert lines[2] == "| 1 | pass | 0 | 2 | 2 | 0.200 | 1 (2) |"
    assert lines[3] == "| 2 | no_highlight | 2 (G1, G3) | n/a | n/a | n/a | n/a |"
    assert lines[4] == "| 3 | unavailable | 1 (G0) | n/a | n/a | n/a | n/a |"
    assert lines[5] == "| 4 | no record | n/a | n/a | n/a | n/a | n/a |"
    assert "Surahs: 4. pass: 1, repaired: 0, no_highlight: 1, unavailable: 1." in text
    assert "no_highlight share: 25.0% (ADR 0077 R2 cap 1%, a report line for Itqan)." in text


def test_itqan_quality_summary_script_needs_the_gate_for_itqan(tmp_path, capsys):
    script = load_script("ci_quality")
    manifest = tmp_path / "manifest.json"
    manifest.write_text(json.dumps({"schema": 1, "source": "itqan", "public_base": PUBLIC_BASE, "moshafs": [
        {"moshaf_id": 11, "surah_list": [1], "files": []}]}), encoding="utf-8")
    aligned = tmp_path / "aligned"
    aligned.mkdir()
    base = ["--source", "itqan", "--moshaf", "11", "--aligned", str(aligned), "--manifest", str(manifest),
            "--out", str(tmp_path / "quality.md")]
    with pytest.raises(SystemExit) as err:
        script.main(base)
    assert err.value.code == 2
    gate = tmp_path / "gate"
    gate.mkdir()
    (gate / "001.json").write_text(json.dumps({"verdict": "pass", "reasons": []}), encoding="utf-8")
    assert script.main([*base, "--gate", str(gate)]) == 0
    assert "| 1 | pass |" in (tmp_path / "quality.md").read_text(encoding="utf-8")
    with pytest.raises(SystemExit) as err:
        script.main(["--moshaf", "86", "--aligned", str(aligned), "--manifest", str(manifest),
                     "--out", str(tmp_path / "q.md"), "--gate", str(gate)])
    assert err.value.code == 2


def test_itqan_riwayat_names_equal_the_riwayat_the_ingest_tool_ships():
    text = ITQAN_PY.read_text(encoding="utf-8")
    match = re.search(r"SHIPPED_RIWAYAT\s*=\s*frozenset\(\{([^}]*)\}\)", text)
    assert match is not None
    assert set(re.findall(r'"([^"]+)"', match.group(1))) == set(ci.ITQAN_RIWAYAT)


def test_plan_itqan_names_the_riwayah_of_a_non_hafs_chunk(tanzil):
    result = itqan_plan([17], 1, tanzil)
    assert result["chunks"] and all(entry["riwayah"] == "warsh" for entry in result["chunks"])


def test_plan_itqan_hafs_entries_keep_their_shape(tanzil):
    result = itqan_plan([11], 2, tanzil)
    assert all("riwayah" not in entry for entry in result["chunks"])


def test_plan_itqan_plans_hafs_and_warsh_together(tanzil):
    result = itqan_plan([11, 17], 1, tanzil)
    assert {entry["moshaf"]: entry.get("riwayah") for entry in result["chunks"]} == {11: None, 17: "warsh"}


def test_ci_plan_writes_the_riwayah_of_each_itqan_moshaf_for_the_finalize_job(tanzil, tmp_path, monkeypatch):
    spec = importlib.util.spec_from_file_location("ci_plan", REPO / "tools/recitation-align/scripts/ci_plan.py")
    ci_plan = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(ci_plan)
    data = tmp_path / "itqan.json"
    data.write_text(json.dumps(itqan_fixture()), encoding="utf-8")
    output = tmp_path / "github_output"
    monkeypatch.setenv("GITHUB_OUTPUT", str(output))
    code = ci_plan.main(["--source", "itqan", "--moshafs", "11,17", "--quality", "--itqan-data", str(data),
                         "--tanzil", str(tanzil), "--timings-root", str(tmp_path / "none")])
    assert code == 0
    lines = dict(line.split("=", 1) for line in output.read_text(encoding="utf-8").splitlines())
    assert json.loads(lines["riwayat"]) == {"11": "hafs", "17": "warsh"}
