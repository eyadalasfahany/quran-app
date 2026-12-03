"""TextBuilder: the shared cleaning for every format. Only spacing changes; page and heading anchors land exactly
where the next text starts."""

from core.text_builder import TextBuilder


def build(*steps):
    b = TextBuilder()
    for name, *args in steps:
        getattr(b, name)(*args)
    return b.build()


def test_spaces_collapse_and_empty_paragraphs_drop_but_letters_stay():
    text, _, _ = build(("new_paragraph", "  الحمدُ  لله  "), ("new_paragraph", "   "), ("new_paragraph", "وحده"))
    assert text == "الحمدُ لله\nوحده"


def test_a_page_ending_mid_paragraph_anchors_at_the_next_word():
    text, pages, _ = build(("new_paragraph", "آخر الصفحة "), ("end_of_page", 1, 10), ("add", " أول التالية", False))
    assert text == "آخر الصفحة أول التالية"
    assert pages == [(text.index("أول"), 1, 10)]


def test_a_page_ending_a_paragraph_anchors_at_the_next_paragraph():
    text, pages, _ = build(("new_paragraph", "نهاية."), ("end_of_page", 2, 5), ("new_paragraph", "بداية"))
    assert pages == [(text.index("بداية"), 2, 5)]


def test_a_heading_is_a_label_not_text():
    text, _, headings = build(("new_paragraph", "قبل."), ("heading", "باب الماء"), ("new_paragraph", "بعد"))
    assert text == "قبل.\nبعد" and headings == [(text.index("بعد"), "باب الماء")]


def test_a_page_end_at_the_very_end_anchors_at_the_text_end():
    text, pages, _ = build(("new_paragraph", "خاتمة"), ("end_of_page", 3, 1))
    assert pages == [(len(text), 3, 1)]
