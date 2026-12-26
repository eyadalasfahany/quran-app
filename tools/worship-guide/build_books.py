"""Build the readable booklets of the Hajj and Umrah guides (ADR 0158) from رسالة الحرمين, risala.prh.gov.sa.

The Presidency of Religious Affairs publishes each booklet as typed text beside its PDF. The text is copied exactly:
the script only removes markup and decodes HTML entities. It never writes, corrects or drops a word itself.

Quran is the one exception, and it is never copied: the site types verses in ordinary spelling, so each quoted verse
is matched to the app's own mushaf text (the Tanzil seed) and only its place (surah, ayah, words) is written. The app
draws it from its own `verses`, byte for byte.

Checks, any failure stops the build:
- the page's title and the hash of its text match books.json (a changed page must be read and approved again);
- every passage between ﴿ and ﴾ matches the seed word for word, and matches the «[السورة: الآية]» printed after it;
- no Quran is left in the text, and no private-use glyph;
- the words written, with the verses put back, are the page's words, in order.

Usage: python -I tools/worship-guide/build_books.py <cache-dir> [--pin]
"""

from __future__ import annotations

import hashlib
import html
import json
import re
import sqlite3
import sys
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUT = ROOT / 'apps/mobile/src/features/worship-guide/data/books'
CATALOG = OUT.parent / 'books.ts'
SEED = ROOT / 'apps/mobile/assets/db/tanzil-seed.db'
BOOKS = HERE / 'books.json'

MARKS = re.compile('[\u0610-\u061a\u0640\u064b-\u065f\u0670\u06d6-\u06ed\u08d3-\u08ff\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]')
VERSE = re.compile('﴿([^﴾]*)﴾')
CONTENTS = 'لفهرس'


def bare(word: str) -> str:
    """A word's skeleton, for matching only: no marks, no alef or hamza forms, one ya, one ha."""
    word = MARKS.sub('', word.replace('\u0670', ''))
    word = re.sub('[اأإآٱءٔ]', '', word)
    return word.replace('ى', 'ي').replace('ئ', 'ي').replace('ؤ', 'و').replace('ة', 'ه')


Place = tuple[tuple[int, int, int], tuple[int, int, int]]


class Seed:
    def __init__(self) -> None:
        db = sqlite3.connect(f'file:{SEED}?mode=ro', uri=True)
        self.names = {bare(n): i for i, n in db.execute('select id, name_arabic from chapters')}
        self.lengths = {
            (ch, ay): n
            for ch, ay, n in db.execute(
                "select v.chapter_id, v.verse_number, count(*) from words w join verses v on v.id = w.verse_id "
                "where w.char_type = 'word' group by v.id"
            )
        }
        # The site types some verses in ordinary spelling and some in the mushaf's: each index is tried.
        self.indexes = [Index(db, 'text_imlaei'), Index(db, 'text_uthmani')]

    def find(self, text: str) -> list[Place]:
        """Every place the quoted words stand, as its first and last (surah, ayah, word)."""
        tokens = [bare(t) for t in re.sub('[0-9٠-٩.…،؛\\[\\]()]+', ' ', text).split()]
        tokens = [t for t in tokens if t]
        return next((f for f in (i.find(tokens) for i in self.indexes) if f), []) if tokens else []


class Index:
    """The whole mushaf's words in order, in one of the seed's two spellings."""

    def __init__(self, db: sqlite3.Connection, column: str) -> None:
        self.words: list[tuple[str, int, int, int]] = []
        for text, ch, ay, pos in db.execute(
            f"select w.{column}, v.chapter_id, v.verse_number, w.position from words w join verses v on v.id = w.verse_id "
            "where w.char_type = 'word' order by v.id, w.position"
        ):
            for part in text.split():
                if bare(part):
                    self.words.append((bare(part), ch, ay, pos))
        self.flat = ' ' + ' '.join(w[0] for w in self.words) + ' '
        self.starts = {}
        at = 1
        for i, w in enumerate(self.words):
            self.starts[at] = i
            at += len(w[0]) + 1

    def find(self, tokens: list[str]) -> list[Place]:
        needle = ' ' + ' '.join(tokens) + ' '
        found, at = [], self.flat.find(needle)
        while at >= 0:
            first = self.starts[at + 1]
            found.append((self.words[first][1:], self.words[first + len(tokens) - 1][1:]))
            at = self.flat.find(needle, at + 1)
        return found


def fetch(cache: Path, book: dict) -> str:
    path = cache / f"book-{book['page'].rsplit('/', 1)[-1]}.html"
    if not path.exists():
        request = urllib.request.Request(book['page'], headers={'User-Agent': 'Mozilla/5.0'})
        path.write_bytes(urllib.request.urlopen(request, timeout=60).read())
    return path.read_text(encoding='utf-8')


def plain(markup: str) -> str:
    text = html.unescape(re.sub(r'<[^>]+>', '', markup)).replace('\u00a0', ' ')
    return re.sub(r'\s+', ' ', text).strip()


def blocks_of(page: str) -> tuple[str, list[tuple[str, str]], list[str]]:
    """The page's title, its body as (kind, text) with kind h | s | p, and its footnotes in order."""
    page = re.sub(r'<(script|style|svg)\b.*?</\1>', '', page, flags=re.S)
    title = plain(re.search(r'<title>(.*?)</title>', page, re.S).group(1)).split(' - ')[0]
    hr = page.find('<hr')
    body = page[page.find('<main'):hr]
    notes = page[hr:]
    headed = body.count('<h2') > 2  # one book marks its headings as such; in it a centred line is text
    out = []
    for tag, attrs, inner in re.findall(r'<(p|h2)\b([^>]*)>(.*?)</\1>', body, re.S):
        text = plain(inner)
        if not text:
            continue
        if re.fullmatch(r'[*\s]+', text):
            # A line set in the middle just before the rule is a signature, not the next chapter's title.
            i = len(out)
            while i and out[i - 1][0] == 'h' and not headed:
                out[i - 1] = ('p', out[i - 1][1])
                i -= 1
            continue
        centred = not headed and 'text-align: center' in attrs
        bold = 'font-weight: bold' in inner or '<strong' in inner or '<b>' in inner
        kind = 'h' if tag == 'h2' or centred else 's' if bold and len(text) < 90 and text.endswith(':') else 'p'
        out.append((kind, text))
    kept = []
    for inner in re.findall(r'<p\b[^>]*>(.*?)</p>', notes, re.S):
        text = plain(inner)
        if re.match(r'\(\s*\)', text):
            kept.append(re.sub(r'^\(\s*\)\s*', '', text))
        elif kept and text and 'font-size: 11pt' in inner:
            kept[-1] += '\n' + text
    return title, out, kept


def split_verses(seed: Seed, text: str, errors: list[str]) -> list:
    """The paragraph as strings and verse places. A place is [surah, first ayah, last ayah, first word, last word]; the words
    are null for whole verses."""
    runs, at = [], 0
    for m in VERSE.finditer(text):
        found = seed.find(m.group(1))
        ref = re.match(r'\s*\[?\(?\s*(?:سورة\s*)?([^\[\]():،\d٠-٩]+?)\s*[:،]\s*(?:الآية\s*)?([\d٠-٩]+)', text[m.end():])
        if ref:
            ch = seed.names.get(bare(ref.group(1)).replace(' ', '')) or seed.names.get(bare(ref.group(1)))
            ay = int(ref.group(2))
            if ch:
                near = [f for f in found if f[0][0] == ch and f[0][1] <= ay <= f[1][1]]
                if found and not near:
                    errors.append(f'REF {ref.group(0)} is not where the words stand: {m.group(1)[:70]}')
                found = near or found
            else:
                errors.append(f'NAME {ref.group(1)}')
        if len(found) != 1:
            errors.append(f'{len(found)} places: {m.group(1)[:110]} | {text[m.end():m.end()+30]}')
            at_text = None
        else:
            (ch, first, word_from), (last_ch, last, word_to) = found[0]
            if ch != last_ch:
                errors.append(f'crosses surahs: {m.group(1)[:70]}')
            if word_from == 1 and word_to == seed.lengths[(ch, last)]:
                word_from = word_to = None  # whole verses
            at_text = {'q': [ch, first, last, word_from, word_to]}
        if text[at:m.start()]:
            runs.append(text[at:m.start()])
        runs.append(at_text)
        at = m.end()
    if text[at:]:
        runs.append(text[at:])
    return runs


def catalog(spec: list[dict]) -> str:
    """books.ts: every booklet, in the order the guides list them. A readable one loads its text when it is opened."""
    lines = [
        '// Generated by tools/worship-guide/build_books.py from books.json. Do not edit by hand (ADR 0158).',
        "import type { BookText, WorshipBook } from './bookModel';",
        '',
        'export const WORSHIP_BOOKS = [',
    ]
    for b in spec:
        lines += [
            '  {',
            f"    id: '{b['id']}',",
            f"    title: {json.dumps(b['title'], ensure_ascii=False)},",
            f"    author: '{b['author']}',",
            f"    guides: [{', '.join(repr(g) for g in b['guides'])}],",
            f"    page: '{b['page']}',",
            f"    pdf: '{b['pdf']}',",
            f"    cover: require('../../../../assets/images/worship-books/{b['id']}.webp') as number,",
            f"    pages: {b['pages']}," if 'pages' in b else f"    load: () => require('./books/{b['id']}.json') as BookText,",
            '  },',
        ]
    lines += ['] as const satisfies readonly WorshipBook[];', '', "export type WorshipBookId = (typeof WORSHIP_BOOKS)[number]['id'];", '']
    return '\n'.join(lines)


def main() -> None:
    cache = Path(sys.argv[1])
    pin = '--pin' in sys.argv
    cache.mkdir(parents=True, exist_ok=True)
    spec = json.loads(BOOKS.read_text(encoding='utf-8'))
    seed, errors = Seed(), []
    OUT.mkdir(parents=True, exist_ok=True)
    for book in spec:
        if 'sha256' not in book:
            continue  # a booklet the site gives only as a PDF
        title, blocks, notes = blocks_of(fetch(cache, book))
        digest = hashlib.sha256('\n'.join([k + t for k, t in blocks] + notes).encode()).hexdigest()
        if pin:
            book['sha256'] = digest
        elif digest != book['sha256']:
            errors.append(f"{book['id']}: the page changed ({digest})")
        if title != book['title']:
            errors.append(f"{book['id']}: title is {title}")
        start = next(i for i, (_, t) in enumerate(blocks) if bare(t).startswith(bare('بسم') + ' '))
        chapters, heading = [], []
        for kind, text in blocks[start:]:
            if kind == 'h' and bare(text).startswith(CONTENTS):
                break  # the printed book's list of page numbers
            if kind == 'h' and not bare(text).startswith(bare('بسم') + ' '):
                heading.append(text)
                continue
            if heading or not chapters:
                chapters.append({'title': heading, 'blocks': []})
                heading = []
            if bare(text).startswith(CONTENTS) and len(text) < 12:
                break  # the printed book's list of page numbers
            chapters[-1]['blocks'].append({'k': 's' if kind == 's' else 'p', 't': split_verses(seed, text, errors)})
        if len(chapters) > 1 and not chapters[0]['title'] and len(chapters[0]['blocks']) == 1:
            chapters[1]['blocks'].insert(0, chapters.pop(0)['blocks'][0])  # the basmala alone opens the first chapter
        if heading:
            errors.append(f"{book['id']}: a heading ends the book: {heading}")
        # The notes are numbered through the book: a chapter's notes are the next numbers, met in order in its text.
        met = 0
        for c in chapters:
            first = met + 1
            for n in re.findall(r'\((\d+)\)', ' '.join(run for b in c['blocks'] for run in b['t'] if isinstance(run, str))):
                met += int(n) == met + 1
            c['notes'] = [first, met]
        if met != len(notes):
            errors.append(f"{book['id']}: {len(notes)} notes, {met} marks")
        for c in chapters:
            for b in c['blocks']:
                for run in b['t']:
                    if isinstance(run, str) and re.search('[\u0671\u06e1\u06d6-\u06db\ue000-\uf8ff﴿﴾]', run):
                        errors.append(f"{book['id']}: Quran or a private glyph left in the text: {run[:120]}")
        out = {'chapters': chapters, 'notes': [split_verses(seed, n, errors) for n in notes]}
        (OUT / f"{book['id']}.json").write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
        verses = sum(isinstance(r, dict) for c in chapters for b in c['blocks'] for r in b['t'])
        print(book['id'], len(chapters), 'chapters', sum(len(c['blocks']) for c in chapters), 'paragraphs', verses, 'verses', len(notes), 'notes')
        for c in chapters:
            print('   ', ' / '.join(c['title']) or '-', len(c['blocks']))
    CATALOG.write_text(catalog(spec), encoding='utf-8')
    if pin:
        BOOKS.write_text(json.dumps(spec, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    if errors:
        sys.exit('\n'.join(errors))


if __name__ == '__main__':
    main()
