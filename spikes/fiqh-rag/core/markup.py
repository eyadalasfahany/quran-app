"""Format readers. Each one only translates its source's markup into TextBuilder calls; the cleaning rules and the
page/heading bookkeeping are shared (core/text_builder.py). They remove markup, never letters or tashkeel.

A new format (e.g. PDF text) gets its own reader here: join visual lines into paragraphs, call end_of_page at each
page break, drop running headers, footers and page numbers.
"""

import html
import re

from core.html_collector import HtmlCollector
from core.text_builder import TextBuilder

PAGE = re.compile(r"PageV(\d+)P(\d+)")
MILESTONE = re.compile(r"(?<![A-Za-z])ms\d+")
ARABIC = re.compile(r"[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]")
HTML_COMMENT = re.compile(r"<!--.*?-->", re.DOTALL)  # e.g. Word CSS pasted into a fatwa as visible text
TAG = re.compile(r"</?[A-Za-z][^<>]*>")  # an HTML tag left in an OpenITI line (Shamela exports): markup
RULE = re.compile(r"<span[^<>]*class=\"matn-hr\"[^<>]*>")  # the printed rule between base text and commentary
SPLIT_TAG = re.compile(
    r"(<[A-Za-z/][^<>\n]*)\n~~"
)  # a tag broken by OpenITI's line wrap (nihaya: 887, every one continued on a ~~ line)


def _add_line(builder: TextBuilder, line: str, new: bool) -> None:
    """One OpenITI text line: page markers inside it become page ends at their exact place."""
    pieces = PAGE.split(line)  # text, volume, page, text, volume, page, text ...
    if new:
        builder.new_paragraph(pieces[0])
    else:
        builder.add(pieces[0])
    for i in range(1, len(pieces), 3):
        builder.end_of_page(int(pieces[i]), int(pieces[i + 1]))
        builder.add(pieces[i + 2], space=False)


def _add_body(builder: TextBuilder, body: str, new: bool) -> None:
    """A line's text, split at the matn-hr rule: the text after a rule starts a new paragraph (commentary)."""
    first, *after_rule = RULE.split(body)
    _add_line(builder, TAG.sub("", first), new=new)
    for piece in after_rule:
        _add_line(builder, TAG.sub("", piece), new=True)


def clean_openiti(raw: str) -> tuple[str, list[tuple[int, int, int]], list[tuple[int, str]]]:
    """OpenITI mARkdown → (text, pages, headings). `# ` starts a paragraph, `~~` continues one, `### ` is a heading
    (a label, not text), `PageV01P010` ends a printed page, `ms0001` milestones are dropped. HTML span tags (Shamela
    exports, including a tag broken across a line wrap) are markup and are removed; the matn-hr rule between base text
    and commentary starts a new paragraph."""
    builder = TextBuilder()
    raw = SPLIT_TAG.sub(r"\1", raw)
    for line in raw.split("\n"):
        line = MILESTONE.sub("", line)
        if line.startswith("### "):
            builder.heading(TAG.sub("", PAGE.sub("", line[4:])).strip(" |"))
            for volume, page in PAGE.findall(line):
                builder.end_of_page(int(volume), int(page))
        elif line.startswith("# "):
            _add_body(builder, line[2:], new=True)
        else:
            _add_body(builder, line.removeprefix("~~"), new=False)
    return builder.build()


def strip_markup(raw: str) -> str:
    """OpenITI mARkdown → plain text (headings are metadata, not text)."""
    return clean_openiti(raw)[0]


def html_to_text(raw_html: str) -> str:
    """HTML → plain text: tags dropped, entities decoded, block tags become line breaks; <style>/<script> content
    and HTML comments (even ones escaped into visible text) are removed as markup."""
    builder = TextBuilder()
    for paragraph in HtmlCollector.read(raw_html):
        builder.new_paragraph(HTML_COMMENT.sub("", paragraph))
    return builder.build()[0]


SHAMELA_ENTITY = re.compile(r"&(?:#[0-9]+|#[xX][0-9a-fA-F]+|[A-Za-z][A-Za-z0-9]*);")  # only well-formed, with «;»


def shamela_text(body: str) -> str:
    """A Shamela page body → clean text: tags removed (the text they wrap is kept), «\\r» → «\\n», entities decoded.
    Nothing else changes: no whitespace is collapsed, no letter, tashkeel or punctuation is touched. Tags go first, so
    a decoded «&lt;span&gt;» stays text."""
    no_tags = TAG.sub("", body).replace("\r", "\n")
    return SHAMELA_ENTITY.sub(lambda m: html.unescape(m[0]), no_tags)


def removed_html_comments(raw_html: str) -> list[str]:
    """The comment blocks html_to_text removes (for the test that they hold no Arabic text)."""
    return [m for p in HtmlCollector.read(raw_html) for m in HTML_COMMENT.findall(p)]


def arabic_only(text: str) -> str:
    """Every Arabic-script character in order (letters, tashkeel, Arabic punctuation). Used by the fidelity test."""
    return "".join(ARABIC.findall(text))
