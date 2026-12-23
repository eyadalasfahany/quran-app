"""Corpus loaders and the app's number rules, on synthetic fixture files. The real pins and the order are read from
apps/api/config/hadith.php (no hadith text is printed)."""

import hashlib
import json

import pytest

from core.corpus_entry import CorpusEntry
from core.hadith_config import HADITH_PHP, HadithConfig
from core.hadith_corpus import HadithCorpus
from core.hadith_number import HadithNumber
from core.hadith_order import HadithOrder
from core.quran_corpus import ROOT, QuranCorpus


def test_quran_corpus_reads_verse_keys_and_keeps_text(tmp_path):
    f = tmp_path / "q.txt"
    f.write_text("1|1|نص تجريبي أ\n2|255|نص تجريبي ب\n", encoding="utf-8")
    assert list(QuranCorpus(f)) == [
        CorpusEntry("quran", "1:1", "نص تجريبي أ"),
        CorpusEntry("quran", "2:255", "نص تجريبي ب"),
    ]


def test_fawazahmed0_numbers_follow_php_string_cast(tmp_path):
    fawaz = tmp_path / "fawaz"
    fawaz.mkdir()
    doc = {
        "metadata": {},
        "hadiths": [
            {"hadithnumber": 7, "text": "FIXTURE 1"},
            {"hadithnumber": 402.2, "text": "FIXTURE 2"},
            {"hadithnumber": 690.0, "text": "FIXTURE 3"},
            {"hadithnumber": 8, "text": ""},
            {"hadithnumber": 9},
        ],
    }
    (fawaz / "ara-nawawi.json").write_text(json.dumps(doc), encoding="utf-8")
    (fawaz / "ara-bukhari.json").write_text(json.dumps({"hadiths": []}), encoding="utf-8")
    corpus = HadithCorpus(fawaz_dir=fawaz, openiti_dir=tmp_path / "none", config=HadithConfig())
    got = list(corpus.fawazahmed0())
    assert got == [
        CorpusEntry("nawawi40", "7", "FIXTURE 1"),
        CorpusEntry("nawawi40", "402.2", "FIXTURE 2"),
        CorpusEntry("nawawi40", "690", "FIXTURE 3"),
    ]


def test_openiti_repeats_are_stored_as_n_k_and_empty_text_is_skipped(tmp_path):
    openiti = tmp_path / "openiti"
    openiti.mkdir()
    entries = [
        {"hadith_number": "5", "occurrence": 1, "text_ar": "FIXTURE a"},
        {"hadith_number": "5", "occurrence": 2, "text_ar": "FIXTURE b"},
        {"hadith_number": "6", "occurrence": 1, "text_ar": ""},
        {"hadith_number": "7/1", "occurrence": 1, "text_ar": "FIXTURE c"},
    ]
    (openiti / "ahmad.json").write_text(json.dumps({"entries": entries}), encoding="utf-8")
    corpus = HadithCorpus(fawaz_dir=tmp_path, openiti_dir=openiti, config=HadithConfig())
    assert list(corpus.openiti()) == [
        CorpusEntry("ahmad", "5", "FIXTURE a"),
        CorpusEntry("ahmad", "5 (2)", "FIXTURE b"),
        CorpusEntry("ahmad", "7/1", "FIXTURE c"),
    ]


def test_hadith_number_rules():
    assert HadithNumber.from_fawazahmed0(402.2) == "402.2"
    assert HadithNumber.from_fawazahmed0(690.0) == "690"
    assert HadithNumber.from_fawazahmed0(12) == "12"
    assert HadithNumber.from_openiti("1431", 1) == "1431"
    assert HadithNumber.from_openiti("1431", 2) == "1431 (2)"
    with pytest.raises(TypeError):
        HadithNumber.from_fawazahmed0(True)


def test_collection_order_is_the_app_config_list():
    order = HadithOrder()
    assert order.slugs[:3] == ["bukhari", "muslim", "abudawud"]
    assert len(order.slugs) == 19 and len(set(order.slugs)) == 19
    assert order.rank("bukhari") < order.rank("muslim") < order.rank("bayhaqi")
    php = HADITH_PHP.read_text(encoding="utf-8")
    for slug in order.slugs:
        assert f"'{slug}'" in php


def test_slug_map_and_pins_are_read_from_the_config():
    config = HadithConfig()
    assert config.fawazahmed0_slug_map() == {"nawawi": "nawawi40", "qudsi": "qudsi40", "dehlawi": "shahwaliullah40"}
    assert len(config.fawazahmed0_pins()) == 10


def test_pinned_fawazahmed0_files_match_the_config_sha256():
    config = HadithConfig()
    data_dir = ROOT / "spikes/fiqh-rag/data/hadith"
    if not data_dir.exists():
        pytest.skip("the pinned copies are git-ignored and absent")
    for stem, expected in config.fawazahmed0_pins().items():
        digest = hashlib.sha256((data_dir / f"ara-{stem}.json").read_bytes()).hexdigest()
        assert digest == expected, stem


def test_openiti_file_stems_are_app_collections():
    order = set(HadithOrder().slugs)
    openiti = ROOT / "apps/api/database/data/hadith/openiti"
    if not openiti.exists():
        pytest.skip("the OpenITI data files are absent")
    stems = {p.stem for p in openiti.glob("*.json")}
    assert len(stems) == 9 and stems <= order
