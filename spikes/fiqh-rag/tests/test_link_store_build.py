"""LinkStoreBuild on placeholder corpora: the store, manifest and report agree; two builds give the same sha256."""

import json
import sqlite3

from core.corpus_entry import CorpusEntry
from core.file_sha256 import FileSha256
from core.hadith_order import HadithOrder
from core.link_store_build import LinkStoreBuild
from tests.link_fixtures import A, B, FakeCollections, H, passage

H2 = ["قطط", "ررر", "ذذذ", "ييي", "ككك", "لللل"]  # in one collection only
QURAN = [CorpusEntry("quran", "1:1", " ".join(A)), CorpusEntry("quran", "1:2", " ".join(B))]
HADITH = [
    CorpusEntry("bukhari", "1", " ".join(H)),  # the same words as muslim 7: ambiguous, no link
    CorpusEntry("muslim", "7", " ".join(H)),
    CorpusEntry("ahmad", "3 (2)", " ".join(H2)),
]
THRESHOLDS = {"source": "test fixture", "n_quran": 3, "n_hadith": 3, "max_hadith_spread": 100, "hadith_links": True}
PASSAGES = [
    passage("p-1", " ".join(A) + " فاصل " + " ".join(H2)),  # ayah + hadith
    passage("p-2", " ".join(H)),  # ambiguous: no link
    passage("p-3", "كلام بلا وصلة"),  # nothing
    passage("p-4", " ".join(A[2:]) + " " + " ".join(B[:3])),  # one run across two ayat: split into two links
]


def build(folder, passages=PASSAGES, limit=None, thresholds=THRESHOLDS):
    folder.mkdir(parents=True, exist_ok=True)
    return LinkStoreBuild(
        folder,
        thresholds,
        QURAN,
        HADITH,
        passages,
        order=HadithOrder(FakeCollections()),
        corpora={"quran": {"sha256": "x"}},
        passages_sha256="y",
        limit=limit,
    )


def store_rows(folder):
    with sqlite3.connect(folder / "passage_links.sqlite") as db:
        return db.execute("SELECT passage_id, n, h, links FROM passage_links ORDER BY passage_id").fetchall()


def test_the_store_has_the_passages_with_links_only_and_their_links_are_checked(tmp_path):
    build(tmp_path / "out").run()
    rows = store_rows(tmp_path / "out")
    assert [r[0] for r in rows] == ["p-1", "p-4"]
    by_id = {r[0]: json.loads(r[3]) for r in rows}
    p1 = next(p for p in PASSAGES if p.id == "p-1")
    assert [(l["kind"], p1.text[l["start"] : l["end"]]) for l in by_id["p-1"]] == [
        ("ayah", " ".join(A)),
        ("hadith", " ".join(H2)),
    ]
    p4 = next(p for p in PASSAGES if p.id == "p-4")
    assert [(l["verse_key"], p4.text[l["start"] : l["end"]]) for l in by_id["p-4"]] == [
        ("1:1", " ".join(A[2:])),
        ("1:2", " ".join(B[:3])),
    ]
    for pid, n, _h, _links in rows:
        text = next(p.text for p in PASSAGES if p.id == pid)
        assert n == len(text)
        starts = [l["start"] for l in json.loads(_links)]
        ends = [l["end"] for l in json.loads(_links)]
        assert starts == sorted(starts) and all(e <= s for e, s in zip(ends, starts[1:]))
        assert all(0 <= l["start"] < l["end"] <= n for l in json.loads(_links))


def test_the_manifest_and_the_report_agree_with_the_rows(tmp_path):
    out = tmp_path / "out"
    manifest = build(out).run()
    rows = store_rows(out)
    report = json.loads((out / "build_report.json").read_text(encoding="utf-8"))
    link_total = sum(len(json.loads(r[3])) for r in rows)
    assert manifest["passages"] == report["passages"] == len(PASSAGES)
    assert manifest["passages_with_links"] == report["passages_with_links"] == len(rows) == 2
    assert sum(manifest["links"].values()) == report["links"]["ayah"] + report["links"]["hadith"] == link_total
    assert report["ambiguous_runs_dropped"] >= 1  # the repeated hadith in two collections
    assert report["split_run_pairs_approx"] == 1
    assert manifest["store_sha256"] == FileSha256.of(out / "passage_links.sqlite")
    assert manifest["store_bytes"] == (out / "passage_links.sqlite").stat().st_size
    assert manifest["thresholds"] == {"n_quran": 3, "n_hadith": 3, "max_hadith_spread": 100, "hadith_links": True}
    assert manifest["thresholds_measured_from"] == "test fixture"
    assert manifest["corpora"] == {"quran": {"sha256": "x"}}


def test_two_builds_of_the_same_inputs_give_the_same_store_bytes(tmp_path):
    first = build(tmp_path / "one").run()
    second = build(tmp_path / "two").run()
    assert first["store_sha256"] == second["store_sha256"]
    assert (tmp_path / "one" / "passage_links.sqlite").read_bytes() == (
        tmp_path / "two" / "passage_links.sqlite"
    ).read_bytes()


def test_a_slice_is_built_from_the_passages_given_and_the_manifest_says_so(tmp_path):
    manifest = build(tmp_path / "slice", passages=PASSAGES[:2], limit=2).run()  # PassageLines applies the limit
    assert manifest["passages"] == 2
    assert manifest["limit"] == 2
    assert [r[0] for r in store_rows(tmp_path / "slice")] == ["p-1"]


def test_with_hadith_links_off_only_ayah_links_are_made(tmp_path):
    build(tmp_path / "out", thresholds={**THRESHOLDS, "hadith_links": False}).run()
    kinds = {link["kind"] for _pid, _n, _h, links in store_rows(tmp_path / "out") for link in json.loads(links)}
    assert kinds == {"ayah"}
