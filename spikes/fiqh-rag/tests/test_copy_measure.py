"""Copy measures on a small OpenITI-like text, and the usable rule at its boundaries (no network)."""

from core.copy_measure import body_of, measure, usable
from core.markup import PAGE

PLACEHOLDER = "نص تجريبي ١ — ليس ذكرًا"
SAMPLE = "\n".join(
    [
        "######OpenITI#",
        "#META#Header#End#",
        "### | كتاب الطهارة",
        "### | فصل",
        "# " + PLACEHOLDER + ". ثم " + PLACEHOLDER + "، " + PLACEHOLDER + ".",
        "PageV01P002",
        "~~ " + PLACEHOLDER + ": نص آخر.",
        "### || عنوان فرعي",
        "### | كتاب الزكاة",
        "PageV01P003 " + PLACEHOLDER + ".",
    ]
)


def test_measure_counts_on_an_openiti_like_text():
    m = measure(SAMPLE)
    assert m["chars"] == len(body_of(SAMPLE))  # the book text, not the header
    assert m["full_stops"] == SAMPLE.count(".") == 4
    assert m["colons"] == 1
    assert m["page_markers"] == 2
    assert m["top_headings"] == 3  # the single-bar headings only, not «### ||»
    assert m["kitab_headings"] == 2


def test_page_markers_match_the_shared_page_pattern():
    assert len(PAGE.findall(SAMPLE)) == measure(SAMPLE)["page_markers"]


def test_a_copy_with_fewer_than_ten_page_markers_is_not_usable():
    assert usable({"chars": 100, "full_stops": 50, "page_markers": 9}) == "no page markers"
    assert usable({"chars": 100, "full_stops": 50, "page_markers": 10}) is None


def test_punctuation_rule_at_the_boundary():
    # one full stop per 10,000 characters is enough; fewer is not
    assert usable({"chars": 100_000, "full_stops": 10, "page_markers": 10}) is None
    assert usable({"chars": 100_001, "full_stops": 10, "page_markers": 10}) == "almost no punctuation"


def test_page_markers_are_checked_before_punctuation():
    assert usable({"chars": 1_000_000, "full_stops": 0, "page_markers": 0}) == "no page markers"


def test_punctuation_in_the_header_does_not_count():
    """The #META# header carries punctuation of its own (a name, a publisher, a year); only the book text counts."""
    header = """\
######OpenITI#
#META# 010.AuthorNAME\t:: أبو عبد الله، محمد. بن: الحسن.
#META# 999.MiscINFO\t:: NODATA. NODATA. NODATA. NODATA. NODATA:
#META#Header#End#
"""
    body = "# " + PLACEHOLDER + " بلا نقط\nPageV01P002\n### | كتاب الطهارة"
    m = measure(header + body)
    assert m["full_stops"] == 0
    assert m["colons"] == 0
    assert body_of(header + body).endswith(body)  # the book text: everything after the header end
    assert m["chars"] == len(body_of(header + body))
    assert m["page_markers"] == 1
    assert m["top_headings"] == 1


def test_a_file_without_a_header_end_is_measured_whole():
    assert body_of("نص. بلا ترويسة") == "نص. بلا ترويسة"
