"""Opening-letter table (plan step 12). Invented letters and placeholder words only; no torch needed except where noted."""

import os
from pathlib import Path

import pytest

from recitation_align import muqattaat, riwayah_text
from recitation_align.muqattaat import HAFS, MuqattaatMismatch, derive, for_ayahs, letters
from recitation_align.riwayah_text import RiwayahAyahs
from recitation_align.text import load_tanzil, norm

REAL_TANZIL = Path(__file__).resolve().parents[3] / "packages/quran-text-check/data/tanzil-quran-simple-1.1.txt"

# invented letter-name groups: "باء تاء" is spelled ب ت (token "بت"), "ثاء جيم" is ث ج (token "ثج")
BT, TJ = "باء تاء", "ثاء جيم"


def test_hafs_table_is_the_table_the_aligner_has_always_used():
    assert len(HAFS) == 30
    assert HAFS[(2, 1)] == "الف لام ميم"
    assert HAFS[(42, 1)] == "حا ميم"
    assert HAFS[(42, 2)] == "عين سين قاف"
    assert HAFS[(68, 1)] == "نون"
    assert sorted(k for k in HAFS if k[0] == 42) == [(42, 1), (42, 2)]


def test_groups_follow_the_hafs_table_in_recited_order():
    assert muqattaat.GROUPS[42] == ["حا ميم", "عين سين قاف"]
    assert muqattaat.GROUPS[2] == ["الف لام ميم"]


def test_a_tanzil_text_gets_the_hafs_table_keyed_to_position_one():
    ayahs = load_tanzil(REAL_TANZIL)
    table = for_ayahs(ayahs)
    assert table == {(s, a, 1): names for (s, a), names in HAFS.items()}


def _riwayah_text(ayahs, key="warsh"):
    """A riwayah-marked text of invented words: the basmala `(1, 0)` is `B1 B2`, and every surah needs ayah 1."""
    full = {(1, 0): "B1 B2", (1, 1): "XY", **ayahs}
    for surah in range(2, 115):
        full.setdefault((surah, 1), "XY")
    return RiwayahAyahs(key, full)


def test_derive_matches_a_single_token_ayah():
    ayahs = _riwayah_text({(5, 1): "بت XY"})
    assert derive(ayahs, groups={5: [BT]}) == {(5, 1, 1): BT}


def test_derive_matches_two_groups_on_tokens_one_and_two_of_one_ayah():
    ayahs = _riwayah_text({(5, 1): "بت ثج XY"})
    assert derive(ayahs, groups={5: [BT, TJ]}) == {(5, 1, 1): BT, (5, 1, 2): TJ}


def test_derive_matches_groups_split_across_two_ayahs():
    ayahs = _riwayah_text({(5, 1): "بت", (5, 2): "ثج XY"})
    assert derive(ayahs, groups={5: [BT, TJ]}) == {(5, 1, 1): BT, (5, 2, 1): TJ}


def test_derive_skips_the_basmala_prefix_of_ayah_one():
    # surah 2 ayah 1 carries the two basmala words in front (as the riwayah text does for surahs 2 to 114)
    ayahs = _riwayah_text({(2, 1): "B1 B2 بت XY"})
    assert derive(ayahs, groups={2: [BT]}) == {(2, 1, 1): BT}


def test_derive_refuses_a_group_with_no_matching_token_and_names_the_surah():
    ayahs = _riwayah_text({(5, 1): "XY ZW"})
    with pytest.raises(MuqattaatMismatch, match="surah 5"):
        derive(ayahs, groups={5: [BT]})


def test_derive_refuses_a_surah_that_is_not_in_the_text():
    ayahs = _riwayah_text({})
    with pytest.raises(MuqattaatMismatch, match="surah 200: the surah is not in the text"):
        derive(ayahs, groups={200: [BT]})


@pytest.mark.skipif(os.environ.get("RIWAYAH_REAL_TEXT") != "1", reason="needs the pinned files (RIWAYAH_REAL_TEXT=1)")
def test_real_riwayah_texts_derive_the_expected_keys():
    shubah = for_ayahs(riwayah_text.load("shubah").ayahs)
    assert shubah == {(s, a, 1): names for (s, a), names in HAFS.items()}
    for key in ("warsh", "qalun"):
        table = for_ayahs(riwayah_text.load(key).ayahs)
        assert len(table) == 30
        assert sorted(k for k in table if k[0] == 42) == [(42, 1, 1), (42, 1, 2)]
        assert (2, 1, 1) in table and (7, 1, 1) in table


def test_letters_keep_the_warsh_alef_and_the_superscript_alef():
    # norm drops U+0870 and U+0670; the matching key keeps them as alef
    assert letters("\u0870\u0644\u064e\u0645\u0635") == "المص"
    assert letters("\u0644\u0670\u0645") == "لام"
    assert norm("\u0870\u0644") == "ل"




def test_expand_accepts_the_old_two_key_shape_and_the_position_shape():
    pytest.importorskip("torch", exc_type=ImportError)  # align imports torch; skip when it cannot load here
    from recitation_align.align import _expand_muqattaat
    ayahs = {(1, 1): "XY", (5, 1): "بت XY"}  # a plain (Tanzil-shaped) text
    for table in ({(5, 1): BT}, {(5, 1, 1): BT}):
        out = [(1, 1, "بت", "بت"), (1, 2, "XY", "xy")]
        assert _expand_muqattaat(5, ayahs, out, table) == 1
        assert out[0] == (1, 1, "بت", norm(BT))
        assert out[1] == (1, 2, "XY", "xy")


def test_expand_refuses_a_letter_mismatch_with_the_surah_and_ayah():
    pytest.importorskip("torch", exc_type=ImportError)
    from recitation_align.align import _expand_muqattaat
    ayahs = {(1, 1): "XY", (5, 1): "ثج XY"}
    with pytest.raises(MuqattaatMismatch, match="5:1: letters do not match"):
        _expand_muqattaat(5, ayahs, [(1, 1, "ثج", "ثج"), (1, 2, "XY", "xy")], {(5, 1, 1): BT})
