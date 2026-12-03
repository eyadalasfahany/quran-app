"""Readable HTML of a book's indexed كتابs, for checking passages against pages by eye. Display only."""

import html

from core.chunker import Chunker
from core.openiti_loader import OpenITILoader
from core.section import Section

STYLE = """body{font-family:"Amiri","Noto Naskh Arabic","Geeza Pro",serif;font-size:20px;line-height:2;max-width:46em;margin:2em auto;padding:0 1em;color:#222}
h1{font-size:1.6em}h2{font-size:1.4em;margin-top:2em;color:#0a5}h3{font-size:1.1em;color:#0a5}p{margin:.4em 0;text-align:justify}
.page{direction:ltr;text-align:center;color:#888;font-size:.7em;border-top:1px dashed #ccc;margin:1em 0}
.pid{direction:ltr;display:inline-block;font:12px monospace;color:#fff;background:#999;border-radius:4px;padding:0 6px;margin-top:1em}
nav{font-size:.8em;line-height:1.6}"""


class BookRenderer:
    """Works from Sections and passages, so any source with pages and headings renders the same way."""

    def __init__(self, loader: OpenITILoader):
        self.loader = loader

    @staticmethod
    def _text(text: str) -> str:
        return "".join(f"<p>{html.escape(line)}</p>" for line in text.split("\n") if line)

    def _body(self, section: Section, start: int, end: int, toc: list[str], n: int) -> str:
        """The passage's text with headings and page ends placed exactly where their anchors fall."""
        events = sorted([(a, 0, t) for a, t in section.headings] + [(a, 1, f"{v}/{p}") for a, v, p in section.pages])
        out, pos = [], start
        for anchor, kind, value in events:
            if not start <= anchor < end:
                continue
            out.append(self._text(section.text[pos:anchor]))
            pos = anchor
            if kind == 0:
                hid = f"h{n}-{anchor}"
                toc.append(f'<a href="#{hid}">{html.escape(value)}</a>')
                out.append(f'<h3 id="{hid}">{html.escape(value)}</h3>')
            else:
                vol, page = value.split("/")
                out.append(f'<div class="page" id="v{vol}p{page}">end of vol {vol}, page {page}</div>')
        out.append(self._text(section.text[pos:end]))
        return "\n".join(out)

    def html(self) -> str:
        book, chunker, parts, toc = self.loader.book, Chunker(), [], []
        for n, section in enumerate(self.loader.sections()):
            parts.append(f"<h2>{html.escape(section.chapter)}</h2>")
            for p in chunker.passages(section):
                parts.append(
                    f'<span class="pid" id="{p.id}">{p.id} · vol {p.volume} p {p.page_start}–{p.page_end}</span>'
                )
                parts.append(self._body(section, p.offset, p.offset + len(p.text), toc, n))
        return (
            f'<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>{html.escape(book.title)}</title>'
            f"<style>{STYLE}</style><h1>{html.escape(book.title)} — {html.escape(book.author)}</h1>"
            f"<p>{html.escape(' + '.join(book.chapters))} · OpenITI {book.repo}@{book.sha[:7]}</p>"
            f"<details><summary>Headings</summary><nav>{' · '.join(toc)}</nav></details>" + "\n".join(parts) + "</html>"
        )
