#!/usr/bin/env python3
"""Builds apps/api/resources/svg-mushaf/tajweed-overlay-hafs.json: which letter pieces of each Madinah page are drawn in
which tajweed colour (ADR 0121, Part B).

The pack's page artwork draws joined letters as one shape, so a colour cannot be given to one letter of it. quran.ws's
letter pages (CC BY 4.0, the artwork under the King Fahd Complex's terms) split the same KFGQPC drawing letter by letter,
in the same page coordinates. The app draws the page untouched in ink, then each coloured letter piece on top in its
tajweed colour. This script picks those pieces; the API's `mushaf:build-tajweed` reads the same pinned pages and encodes
them into the separate tajweed pack.

A piece's colour is the colour, in assets/db/tajweed.db (`verse_colours`, the runs Reading and Focus use), of the letter
or mark it draws. Letters are paired by aligning, ayah by ayah, the base letters of the page's words with the base
letters of the seed's `text_uthmani` (word splits can differ between the two texts). Neither text is changed.

Output: {source, letters, tajweed_db_sha256, seed_sha256, colours, pages: {"N": {"sha256": ..., "pieces": [[i, c], ...]}}}
  i = the index of the piece among the page's <path> elements that sit inside a g.letter, in document order;
  c = an index into colours. Only coloured pieces are listed.

Usage: python3 scripts/build-tajweed-mushaf-map.py [seed.db] [tajweed.db] [out.json] [cache-dir]
"""
import difflib
import hashlib
import json
import os
import sqlite3
import sys
import unicodedata
import urllib.request
import xml.etree.ElementTree as ET

VERSION = 'v2.0.0'
URL = 'https://cdn.quran.ws/svg/elements/' + VERSION + '/letters/pages/{:03d}.svg'
PAGES = 604
NS = '{http://www.w3.org/2000/svg}'

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
SEED = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', 'assets', 'db', 'tanzil-seed.db')
TAJ = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, '..', 'assets', 'db', 'tajweed.db')
OUT = sys.argv[3] if len(sys.argv) > 3 else os.path.join(ROOT, 'apps', 'api', 'resources', 'svg-mushaf', 'tajweed-overlay-hafs.json')
CACHE = sys.argv[4] if len(sys.argv) > 4 else None

# A mark name on the letter page -> the code points it can be in our text. Marks drawn as part of the letter
# (dots, the wasl sign) take the letter's colour.
MARK_CHARS = {'fathah': '\u064E', 'kasrah': '\u0650', 'dammah': '\u064F', 'sukun': '\u0652\u06E1', 'rounded_zero': '\u06DF',
              'rectangular_zero': '\u06E0', 'shaddah': '\u0651', 'hamzah': '\u0654\u0655', 'omitted_alif': '\u0670',
              'maddah': '\u0653', 'tanwin_al_fath': '\u064B\u08F0', 'tanwin_al_damm': '\u064C\u08F1',
              'tanwin_al_kasr': '\u064D\u08F2', 'small_waw': '\u06E5', 'small_yaa': '\u06E6', 'small_meem': '\u06E2\u06ED',
              'saktah': '\u06DC'}
BODY_MARKS = {'dot', 'two_dots', 'three_dots', 'hamzat_al_wasl'}
FORM = {'\u0649': '\u064A', '\u06E4': '', '\u0640': ''}


def sha256_bytes(data):
    return hashlib.sha256(data).hexdigest()


def sha256_file(path):
    with open(path, 'rb') as f:
        return sha256_bytes(f.read())


def is_mark(ch):
    return unicodedata.category(ch).startswith('M') or ch == '\u0640'


def is_letter(ch):
    return unicodedata.category(ch).startswith('L')


def clusters(word):
    """[start, end) of each letter with its marks; signs that are no letter (a hizb mark, a space) are left out."""
    out = []
    for i, ch in enumerate(word):
        if out and is_mark(ch):
            out[-1][1] = i + 1
        else:
            out.append([i, i + 1])
    return [c for c in out if is_letter(word[c[0]])]


def words(text):
    res, i = [], 0
    for tok in text.split(' '):
        if any(is_letter(c) for c in tok):
            res.append((i, tok))
        i += len(tok) + 1
    return res


def base(piece):
    return ''.join(FORM.get(c, c) for c in unicodedata.normalize('NFD', piece))[:1]


def page_svg(page):
    if CACHE:
        path = os.path.join(CACHE, f'{page:03d}.svg')
        if os.path.exists(path):
            with open(path, 'rb') as f:
                return f.read()
    req = urllib.request.Request(URL.format(page), headers={'User-Agent': 'quran-app-build'})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                data = r.read()
            break
        except OSError:
            if attempt == 3:
                raise
    if CACHE:
        os.makedirs(CACHE, exist_ok=True)
        with open(os.path.join(CACHE, f'{page:03d}.svg'), 'wb') as f:
            f.write(data)
    return data


class Colourer:
    def __init__(self, seed, taj):
        self.text = dict(seed.execute('select verse_key, text_uthmani from verses'))
        vid = dict(seed.execute('select verse_key, id from verses'))
        self.colours = json.loads(taj.execute("select value from meta where key='colours'").fetchone()[0])
        runs = dict(taj.execute('select verse_id, runs from verse_colours'))
        self.runs = {k: runs.get(v, '') for k, v in vid.items()}
        self.cells = {}
        self.stats = {}

    def count(self, key):
        self.stats[key] = self.stats.get(key, 0) + 1

    def cell(self, k):
        if k not in self.cells:
            c = [None] * len(self.text[k])
            for x in self.runs[k].split(','):
                if x:
                    s, e, col = map(int, x.split('.'))
                    for i in range(s, e):
                        c[i] = col
            self.cells[k] = c
        return self.cells[k]

    def page(self, root):
        """(the page's letter pieces in document order as (owner, kind, mark), alignment per ayah)."""
        self.rasm = {}
        pieces = []

        def walk(el, owner):
            cls = el.get('class', '')
            if cls == 'word':
                owner = (el.get('data-word-key'),)
                self.rasm[owner[0]] = el.get('data-rasm-uthmani')
            elif cls == 'letter':
                owner = owner[:1] + (int(el.get('data-at').split()[0]),)  # a joined pair (لا) lists both letters: the first decides
            elif cls in ('basmalah', 'surah-name', 'ayah-mark'):
                owner = None
            if el.tag == NS + 'path' and owner is not None and len(owner) == 2:
                pieces.append((owner, el.get('data-kind'), el.get('data-mark')))
            for ch in el:
                walk(ch, owner)

        walk(root, None)
        self.align = {}
        return pieces

    def ayah_align(self, k):
        if k not in self.align:
            keys = sorted((wk for wk in self.rasm if wk.rsplit(':', 1)[0] == k), key=lambda wk: int(wk.rsplit(':', 1)[1]))
            th = [(wk, n, base(self.rasm[wk][x:y])) for wk in keys for n, (x, y) in enumerate(clusters(self.rasm[wk]))]
            us = [(off + x, off + y, base(tok[x:y])) for off, tok in words(self.text[k]) for x, y in clusters(tok)]
            sm = difflib.SequenceMatcher(None, [b for _, _, b in th], [b for _, _, b in us], autojunk=False)
            m = {}
            for a, b, size in sm.get_matching_blocks():
                for j in range(size):
                    m[th[a + j][:2]] = us[b + j][:2]
            self.stats['letters not aligned'] = self.stats.get('letters not aligned', 0) + len(th) - len(m)
            self.align[k] = m
        return self.align[k]

    def colour(self, owner, kind, mark):
        wk, at = owner
        k = wk.rsplit(':', 1)[0]
        if k not in self.text:
            self.count('ayah missing')
            return None
        theirs = self.rasm[wk]
        ca = clusters(theirs)
        ci = next((n for n, (x, y) in enumerate(ca) if x <= at < y), None)
        if ci is None:
            self.count('letter not found')
            return None
        hit = self.ayah_align(k).get((wk, ci))
        if hit is None:
            self.count('letter not aligned')
            return None
        x, y = hit
        ours = self.text[k]
        c = self.cell(k)
        end = y  # a small waw or yaa (category Lm) after a letter belongs to it, with its own marks
        while end < len(ours) and (unicodedata.category(ours[end]) == 'Lm' or is_mark(ours[end])):
            end += 1
        if kind == 'body' and at != ca[ci][0]:  # a sign drawn as its own letter (the dagger alif) that our text writes as a mark
            own = next((i for i in range(x + 1, end) if ours[i] == theirs[at]), None)
            if own is not None:
                return c[own]
            self.count('own letter not in our text')
        if kind == 'body' or mark in BODY_MARKS:
            return c[x]
        chars = MARK_CHARS.get(mark)
        if chars is None:  # a stop sign or other page sign: never coloured
            return None
        for i in range(x + 1, end):
            if ours[i] in chars:
                return c[i]
        self.count('mark taken as its letter')  # e.g. a hamza our text writes inside the letter (أ إ ؤ ئ)
        return c[x]


def main():
    seed = sqlite3.connect(SEED)
    taj = sqlite3.connect(TAJ)
    col = Colourer(seed, taj)
    pages = {}
    total = coloured = 0
    for page in range(1, PAGES + 1):
        data = page_svg(page)
        pieces = col.page(ET.fromstring(data))
        chosen = []
        for i, (owner, kind, mark) in enumerate(pieces):
            c = col.colour(owner, kind, mark)
            if c is not None:
                chosen.append([i, c])
        pages[str(page)] = {'sha256': sha256_bytes(data), 'pieces': chosen}
        total += len(pieces)
        coloured += len(chosen)
        if page % 50 == 0:
            print(f'page {page}: {coloured} of {total} letter pieces coloured', flush=True)
    out = {
        'status': 'pending_review',
        'source': 'quran-ws/quran-svg-elements letter pages, CC BY 4.0 (artwork: KFGQPC terms)',
        'letters': {'version': VERSION, 'url': URL.replace('{:03d}', '{page:03d}')},
        'tajweed_db_sha256': sha256_file(TAJ),
        'seed_sha256': sha256_file(SEED),
        'colours': col.colours,
        'pages': pages,
    }
    with open(OUT, 'w') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
        f.write('\n')
    print(f'{PAGES} pages, {coloured} of {total} letter pieces coloured; {col.stats}')


if __name__ == '__main__':
    main()
