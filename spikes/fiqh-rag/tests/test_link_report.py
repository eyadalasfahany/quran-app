"""LinkReport: counts by kind, madhhab, book and collection; ambiguous runs; adjacent ayah pairs (approximate)."""

from core.link_report import LinkReport
from tests.link_fixtures import A, B, ayah, hadith, passage

TEXT = " ".join(A) + " " + " ".join(B)
A_END = len(" ".join(A))


def test_counts_follow_the_links_given():
    report = LinkReport()
    p = passage("p-1", TEXT, madhhab="maliki", book="كتاب تجريبي")
    report.add(p, [ayah(0, A_END), hadith(A_END + 1, len(TEXT), collection="muslim")], ambiguous_runs=2)
    report.add(passage("p-2", TEXT), [], ambiguous_runs=0)
    out = report.as_dict()
    assert out["passages"] == 2
    assert out["passages_with_links"] == 1
    assert out["links"] == {"ayah": 1, "hadith": 1}
    assert out["by_madhhab"] == {"maliki": 2}
    assert out["by_book"] == {"كتاب تجريبي": 2}
    assert out["by_collection"] == {"muslim": 1}
    assert out["ambiguous_runs_dropped"] == 2


def test_two_ayah_links_with_no_word_between_them_are_counted_as_a_split_pair():
    report = LinkReport()
    report.add(passage("p-1", TEXT), [ayah(0, A_END, "1:1"), ayah(A_END + 1, len(TEXT), "1:2")], 0)
    assert report.split_run_pairs == 1


def test_two_ayah_links_with_a_word_between_them_are_not_a_split_pair():
    text = TEXT + " " + "ابجد"
    middle = text.index("ابجد")
    report = LinkReport()
    report.add(passage("p-1", text), [ayah(0, A_END, "1:1"), ayah(middle, middle + 4, "1:2")], 0)
    assert report.split_run_pairs == 0
