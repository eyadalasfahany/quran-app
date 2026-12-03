"""Reads HTML into paragraphs: block tags start a new paragraph, text is kept as is, and the content of <style> and
<script> is skipped (code for the browser, never shown to readers)."""

from html.parser import HTMLParser


class HtmlCollector(HTMLParser):
    BLOCKS = frozenset({"p", "br", "div", "li", "h1", "h2", "h3", "h4", "tr"})
    HIDDEN = frozenset({"style", "script"})

    def __init__(self):
        super().__init__(convert_charrefs=True)  # decodes entities like &nbsp;
        self.paragraphs: list[str] = [""]
        self.hidden = 0

    def handle_starttag(self, tag, attrs):
        if tag in self.HIDDEN:
            self.hidden += 1
        if tag in self.BLOCKS:
            self.paragraphs.append("")

    def handle_endtag(self, tag):
        if tag in self.HIDDEN:
            self.hidden = max(0, self.hidden - 1)
        if tag in self.BLOCKS:
            self.paragraphs.append("")

    def handle_data(self, data):
        if not self.hidden:
            self.paragraphs[-1] += data

    @classmethod
    def read(cls, raw_html: str) -> list[str]:
        collector = cls()
        collector.feed(raw_html)
        return collector.paragraphs
