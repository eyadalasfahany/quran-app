"""Itqan data file, track parser and URL rules (ADR 0124 decisions 4, 9, 11 and 14; plan step 3). No network."""

from __future__ import annotations

import copy
import json
from pathlib import Path
from typing import Any, Callable

import pytest

from mp3quran_ingest.config import DEFAULT_ITQAN_DATA
from mp3quran_ingest.errors import IngestError
from mp3quran_ingest.itqan import (
    HELD_RECITATIONS,
    KEY_PREFIX,
    ItqanRecitation,
    parse_document,
    parse_track,
    load_recitations,
    strip_client_tag,
    variant_label,
    with_reciter_suffixes,
)
from mp3quran_ingest.keys import object_key

HAFS = "حفص عن عاصم"
SHA = "ab" * 32
URL = "https://storage.cms.itqan.dev/media/uploads/assets/11/recitations/106/001.mp3"


def track(**overrides: Any) -> dict[str, Any]:
    value: dict[str, Any] = {"url": URL, "bytes": 811488, "sha256": SHA, "duration_ms": 46871}
    value.update(overrides)
    return value


def entry(**overrides: Any) -> dict[str, Any]:
    value: dict[str, Any] = {
        "recitation_id": 11,
        "reciter_id": 2,
        "name_ar": "تلاوة تجريبية",
        "name_en": "Test recitation",
        "base_name_ar": "قارئ تجريبي للاختبار",
        "base_name_en": "Test reciter",
        "description_ar": "مصحف مرتل",
        "description_en": "Murattal",
        "riwayah_ar": HAFS,
        "quality": "128kbps",
        "source_version": "1.0",
        "tracks": {"1": track()},
    }
    value.update(overrides)
    return value


def doc(*entries: dict[str, Any]) -> dict[str, Any]:
    return {"schema": 1, "recitations": list(entries) if entries else [entry()]}


def refused(mutate: Callable[[dict[str, Any]], None]) -> None:
    value = copy.deepcopy(doc())
    mutate(value)
    with pytest.raises(IngestError):
        parse_document(value)


def set_track(name: str, value: Any) -> Callable[[dict[str, Any]], None]:
    def mutate(d: dict[str, Any]) -> None:
        d["recitations"][0]["tracks"]["1"][name] = value

    return mutate


def test_good_document_parses_and_keeps_the_order_of_surahs() -> None:
    value = doc(entry(tracks={"3": track(), "1": track(url=URL.replace("001", "002"))}))
    (recitation,) = parse_document(value)
    assert recitation.recitation_id == 11
    assert sorted(recitation.tracks) == [1, 3]
    assert recitation.to_json()["tracks"]["1"]["url"] == URL.replace("001", "002")
    assert list(recitation.to_json()) == [
        "recitation_id", "reciter_id", "name_ar", "name_en", "base_name_ar", "base_name_en", "description_ar",
        "description_en", "riwayah_ar", "quality", "source_version", "tracks",
    ]


def test_committed_data_file_parses_and_holds_no_held_recitation() -> None:
    # ADR 0124: the jam' recitations are held. 190 is copied with its only quality, 192kbps-with-effects (developer, 20 Dec 2026).
    ids = {r.recitation_id for r in load_recitations(DEFAULT_ITQAN_DATA)}
    assert ids and ids.isdisjoint({18, 20, 26, 29, 34}) and 190 in ids


@pytest.mark.parametrize(
    "mutate",
    [
        lambda d: d["recitations"][0].update(extra=1),
        lambda d: d["recitations"][0].pop("quality"),
        lambda d: d.update(extra=1),
        lambda d: d["recitations"].append(entry()),
        lambda d: d["recitations"][0]["tracks"].update({"115": track()}),
        lambda d: d["recitations"][0]["tracks"].update({"0": track()}),
        lambda d: d["recitations"][0]["tracks"].update({"01": track()}),
        lambda d: d["recitations"][0]["tracks"].update({"2": {"url": URL}}),
        lambda d: d["recitations"][0].update(tracks={}),
        lambda d: d["recitations"][0].update(quality=""),
        lambda d: d["recitations"][0].update(name_en="  "),
        lambda d: d["recitations"][0].update(riwayah_ar="الدوري عن أبي عمرو"),
        lambda d: d["recitations"][0].update(recitation_id=0),
        lambda d: d["recitations"][0].update(recitation_id=True),
    ],
)
def test_the_data_file_refuses_bad_recitation_entries(mutate: Callable[[dict[str, Any]], None]) -> None:
    refused(mutate)


@pytest.mark.parametrize("held", sorted(HELD_RECITATIONS))
def test_held_jam_recitations_are_refused(held: int) -> None:
    value = doc(entry(recitation_id=held))
    with pytest.raises(IngestError, match="held back"):
        parse_document(value)


@pytest.mark.parametrize(
    "mutate",
    [
        set_track("sha256", SHA.upper()),
        set_track("sha256", "ab" * 31 + "a"),
        set_track("bytes", 0),
        set_track("bytes", True),
        set_track("duration_ms", 0),
        set_track("url", URL.replace("https", "http")),
        set_track("url", "https://example.com/media/001.mp3"),
        set_track("url", "https://storage.cms.itqan.dev.example.com/media/001.mp3"),
        set_track("url", URL + "?c=taybah-139f"),
        set_track("url", URL + "?x=1"),
        set_track("url", URL[:-4]),
        set_track("generated", True),
        set_track("extra", 1),
    ],
)
def test_the_data_file_refuses_bad_tracks(mutate: Callable[[dict[str, Any]], None]) -> None:
    refused(mutate)


def test_a_repeated_key_in_the_data_file_is_refused(tmp_path: Path) -> None:
    text = json.dumps(doc(), ensure_ascii=False)
    tracks_at = text.index('"tracks": {') + len('"tracks": {')
    repeated = text[:tracks_at] + '"1": ' + json.dumps(track()) + ", " + text[tracks_at:]
    path = tmp_path / "data.json"
    path.write_text(repeated, encoding="utf-8")
    with pytest.raises(IngestError, match="repeats the key"):
        load_recitations(path)


def test_a_duplicate_recitation_id_is_refused_by_the_loader(tmp_path: Path) -> None:
    path = tmp_path / "data.json"
    path.write_text(json.dumps(doc(entry(), entry())), encoding="utf-8")
    with pytest.raises(IngestError, match="appears twice"):
        load_recitations(path)


def test_strip_client_tag_removes_only_c_and_keeps_the_rest() -> None:
    assert strip_client_tag(URL + "?c=taybah-139f") == URL
    assert strip_client_tag(URL) == URL
    for bad in (URL + "?c=x&d=1", URL + "?d=1", URL + "#frag", URL + "?c=x#frag"):
        with pytest.raises(IngestError):
            strip_client_tag(bad)


def test_strip_client_tag_refuses_other_parameters_with_its_own_message() -> None:
    with pytest.raises(IngestError, match="unexpected query parameter"):
        strip_client_tag(URL + "?c=x&token=1")


def raw_track(**overrides: Any) -> dict[str, Any]:
    value: dict[str, Any] = {
        "surah_number": 1,
        "audio_url": URL + "?c=taybah-139f",
        "duration_ms": 46871,
        "size_bytes": 811488,
        "bitrate_kbps": 128,
        "sample_rate_hz": 44100,
        "channels": 1,
        "generated": False,
        "sha256": SHA,
        "ayahs_timings": [],
    }
    value.update(overrides)
    return value


def test_parse_track_strips_the_tag_and_keeps_the_listed_bytes() -> None:
    parsed = parse_track(raw_track(), 11)
    assert parsed.url == URL
    assert (parsed.surah, parsed.bytes, parsed.sha256, parsed.duration_ms) == (1, 811488, SHA, 46871)


@pytest.mark.parametrize(
    "overrides",
    [
        {"generated": True},
        {"surah_number": 115},
        {"surah_number": True},
        {"sha256": SHA.upper()},
        {"size_bytes": 0},
        {"duration_ms": None},
        {"audio_url": URL.replace("https", "http") + "?c=x"},
        {"audio_url": "https://cdn.example.com/media/001.mp3?c=x"},
        {"audio_url": URL + "?x=1"},
    ],
)
def test_parse_track_refusals_name_the_recitation_and_surah(overrides: dict[str, Any]) -> None:
    with pytest.raises(IngestError) as caught:
        parse_track(raw_track(**overrides), 11)
    assert str(caught.value).startswith("recitation 11")


def test_parse_track_names_the_surah_in_its_refusal() -> None:
    with pytest.raises(IngestError, match="recitation 11, surah 1: the track is generated"):
        parse_track(raw_track(generated=True), 11)


def test_the_object_key_of_a_track_carries_the_first_16_hex_of_the_listed_sha() -> None:
    key = object_key(11, 1, SHA, prefix=KEY_PREFIX)
    assert key == f"audio/itqan/11/001-{SHA[:16]}.mp3"
    assert key == "audio/itqan/11/001-" + "ab" * 8 + ".mp3"


def named(recitation_id: int, reciter_id: int, riwayah_ar: str, description_ar: str) -> ItqanRecitation:
    """A recitation with placeholder names; only the fields the suffix rule reads are meaningful."""
    return ItqanRecitation(
        recitation_id=recitation_id,
        reciter_id=reciter_id,
        name_ar="x",
        name_en="x",
        base_name_ar="قارئ تجريبي",
        base_name_en="Test reciter",
        description_ar=description_ar,
        description_en=description_ar.replace("مصحف مرتل برواية", "Murattal"),
        riwayah_ar=riwayah_ar,
        quality="128kbps",
        source_version="1.0",
    )


def test_same_reciter_in_different_riwayat_gets_no_suffix() -> None:
    out = with_reciter_suffixes([named(1, 5, HAFS, "نص تجريبي، ١"), named(2, 5, "ورش عن نافع", "نص تجريبي، ٢")])
    assert [(r.name_ar, r.name_en) for r in out] == [("قارئ تجريبي", "Test reciter")] * 2


def test_same_reciter_in_one_riwayah_gets_the_short_label() -> None:
    prefix = f"مصحف مرتل برواية {HAFS} "
    out = with_reciter_suffixes([named(1, 5, HAFS, prefix + "بالتوسط، نص تجريبي"), named(2, 5, HAFS, prefix + "بقصر المنفصل")])
    assert [r.name_ar for r in out] == ["قارئ تجريبي (بالتوسط)", "قارئ تجريبي (بقصر المنفصل)"]
    assert [r.base_name_ar for r in out] == ["قارئ تجريبي"] * 2  # the base stays, so a rewrite never doubles the label


def test_a_description_without_the_prefix_uses_the_text_before_the_comma() -> None:
    assert variant_label("حفص - مرتل، نص تجريبي", HAFS) == "حفص - مرتل"
    assert variant_label("نص تجريبي بلا فاصلة", HAFS) == "نص تجريبي بلا فاصلة"


@pytest.mark.parametrize(
    ("description", "expected"),
    [
        (f"مصحف مرتل برواية {HAFS} بالتوسط، نص", "بالتوسط"),
        (f"المصحف المرتل برواية {HAFS} بالتوسط، نص", "بالتوسط"),
        ("مصحف مرتل برواية ورش عن نافع المدني عن طريق الأصبهاني، نص", "عن طريق الأصبهاني"),
        (f"مصحف مرتل برواية {HAFS}، نص", f"مصحف مرتل برواية {HAFS}"),  # empty remainder: the head, unchanged
    ],
)
def test_variant_label_strips_the_prefix_and_the_madani_word(description: str, expected: str) -> None:
    riwayah = "ورش عن نافع" if "ورش" in description else HAFS
    assert variant_label(description, riwayah) == expected
