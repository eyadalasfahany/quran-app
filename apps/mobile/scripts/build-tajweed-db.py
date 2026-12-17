#!/usr/bin/env python3
"""Builds assets/db/tajweed.db: tajweed rule spans and colour runs for every ayah of the bundled Tanzil seed (ADR 0121).

The rules come from cpfair/quran-tajweed (data CC BY 4.0), pinned to one commit. Its classifier and decision
trees are downloaded at build time (the repository has no code licence, so nothing of it is copied into ours)
and run on the seed's own `verses.text_uthmani`.

The trees were built on a 2017 Tanzil copy. Each ayah is classified as a copy with three differences reconciled,
and every offset is mapped back onto our text, which is never changed (non-negotiable #1):
  1. the tatweel before a superscript alef (U+0640 U+0670) is skipped;
  2. the space before a waqf mark (U+06D6..U+06DC) is skipped;
  3. ayah 1 of a surah other than 1 and 9 is read after the basmala, as in the 2017 copy.

Colours (verse_colours) follow the standard tajweed-mushaf scheme, measured against QF's tajweed font on 20 pages
(96% of words identical). One table, the same for every ayah (COLOUR_TABLE): which part of each rule's span is
coloured, and in what colour. Dark blue (tafkheem) comes from a second open source, quran.ws's tajwid annotations
(CC BY 4.0, pinned npm package plus its edition text at a pinned commit), placed on our text letter by letter, and
the standard rule for the lam of the Name of Allah (heavy unless a kasra comes before it), which quran.ws disables.

Output tables:
  meta(key TEXT PRIMARY KEY, value TEXT)        source, commit, file hashes, seed hash, rule list
  verse_tajweed(verse_id INTEGER PRIMARY KEY, spans TEXT NOT NULL)
    spans = "start.end.rule" joined by ","; offsets are UTF-16 code units into text_uthmani (what JS strings
    index), end exclusive; rule is an index into meta.rules.

Usage: python3 scripts/build-tajweed-db.py [seed.db] [out.db]
"""
import hashlib
import io
import json
import os
import sqlite3
import sys
import tarfile
import tempfile
import unicodedata
import urllib.request

COMMIT = '496f71cd191da00fa2a37ded79dbbddb033bb0ad'
RAW = f'https://raw.githubusercontent.com/cpfair/quran-tajweed/{COMMIT}'
RULES = ['madd_6', 'madd_muttasil', 'madd_munfasil', 'madd_246', 'madd_2', 'ghunnah', 'ikhfa', 'ikhfa_shafawi', 'iqlab',
         'idghaam_ghunnah', 'idghaam_shafawi', 'qalqalah', 'hamzat_wasl', 'lam_shamsiyyah', 'silent',
         'idghaam_no_ghunnah', 'idghaam_mutajanisayn', 'idghaam_mutaqaribayn']
WAQF = {chr(c) for c in range(0x06D6, 0x06DD)}

# quran.ws tajwid data (CC BY 4.0): npm tarballs and the edition text their offsets are measured against.
QWS_COMMIT = 'dc2db7e422d4a4262bbc47ce3a40abddd85d92a3'
QWS_FILES = {
    'annotations': ('https://registry.npmjs.org/@quran.ws/tajwid-annotations/-/tajwid-annotations-0.1.0.tgz',
                    'e8254797753058fc3818aae30fb08a132466df5d8bd8b4f5ea382ddb70f89ae7'),
    'rules': ('https://registry.npmjs.org/@quran.ws/tajwid-rules/-/tajwid-rules-0.1.0.tgz',
              '91e697ff5f7e2446fdfd0704ea87a92e719b4502ceba864d0fa76fd265490f23'),
    'edition': (f'https://raw.githubusercontent.com/quran-ws/quran-tajweed/{QWS_COMMIT}/editions/uthmani-hafs.json',
                'a37f715634cc1dfec295814b20cb4a6caa9c864b686376afe76011484de237cc'),
}
TAFKHEEM = ('tafkheem-rank-', 'raa-tafkheem')

# Colour order is also the priority where two runs meet on one letter: earlier wins.
COLOURS = ['darkred', 'red', 'orange', 'gold', 'green', 'lightblue', 'darkblue', 'grey']
# rule -> (part, colour); part: 'all' = the whole span, 'head' = its first letter with that letter's marks,
# 'tail' = its last letter with its marks.
COLOUR_TABLE = {
    'madd_6': [('all', 'darkred')], 'madd_muttasil': [('all', 'red')], 'madd_munfasil': [('all', 'red')],
    'madd_246': [('all', 'orange')], 'madd_2': [('all', 'gold')], 'ghunnah': [('all', 'green')],
    'ikhfa': [('head', 'green')], 'ikhfa_shafawi': [('head', 'green')], 'iqlab': [('head', 'green')],
    'idghaam_ghunnah': [('head', 'grey'), ('tail', 'green')], 'idghaam_shafawi': [('tail', 'green')],
    'idghaam_no_ghunnah': [('head', 'grey')], 'idghaam_mutajanisayn': [('head', 'grey')],
    'idghaam_mutaqaribayn': [('head', 'grey')], 'qalqalah': [('all', 'lightblue')], 'hamzat_wasl': [('all', 'grey')],
    'lam_shamsiyyah': [('all', 'grey')], 'silent': [('all', 'grey')],
}
VOWEL = {'\u064e': 'a', '\u064f': 'u', '\u0650': 'i', '\u064b': 'i', '\u064c': 'i', '\u064d': 'i'}  # tanween meets a wasl with a kasra

here = os.path.dirname(os.path.abspath(__file__))
seed_path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(here, '..', 'assets', 'db', 'tanzil-seed.db')
out_path = sys.argv[2] if len(sys.argv) > 2 else os.path.join(here, '..', 'assets', 'db', 'tajweed.db')


def sha256(path):
    with open(path, 'rb') as f:
        return hashlib.sha256(f.read()).hexdigest()


def fetch(work, rel):
    dest = os.path.join(work, rel)
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    with urllib.request.urlopen(f'{RAW}/{rel}', timeout=60) as r, open(dest, 'wb') as f:
        f.write(r.read())
    return dest


def download(url, digest):
    with urllib.request.urlopen(url, timeout=120) as r:
        data = r.read()
    got = hashlib.sha256(data).hexdigest()
    if got != digest:
        sys.exit(f'{url}: sha256 {got}, expected {digest}')
    return data


def npm_json(data, name):
    with tarfile.open(fileobj=io.BytesIO(data)) as t:
        return json.load(t.extractfile(f'package/{name}'))


def is_mark(ch):
    return unicodedata.category(ch).startswith('M') or ch == '\u0640'


def clusters(word):
    """(start, end) of each letter with the marks after it."""
    out = []
    for i, ch in enumerate(word):
        if out and is_mark(ch):
            out[-1][1] = i + 1
        else:
            out.append([i, i + 1])
    return out


def words(text):
    """(offset, word) of each real word; a token made only of marks (a waqf sign) is skipped."""
    res, i = [], 0
    for tok in text.split(' '):
        if tok and not all(is_mark(c) for c in tok):
            res.append((i, tok))
        i += len(tok) + 1
    return res


# Pairing only, never stored or shown: both texts' letters reduced to a shared form so the same letter matches.
EDITION_FORM = {'\u0657': '1', '\u065E': '2', '\u0656': '3', '\u08F0': '1', '\u08F1': '2', '\u08F2': '3', '\u06E1': 'S',
                '\u0652': 'Z', '\u0649': '\u064A', '\u06E4': '', '\u0640': ''}
SEED_FORM = {'\u064B': '1', '\u064C': '2', '\u064D': '3', '\u08F0': '1', '\u08F1': '2', '\u08F2': '3', '\u0652': 'S',
             '\u06DF': 'Z', '\u0649': '\u064A', '\u06E4': '', '\u0640': ''}


def first_letter(form, piece):
    return ''.join(form.get(c, c) for c in unicodedata.normalize('NFD', piece))[:1]


def place_spans(edition_text, seed_text, spans, stats):
    """Map (start, end) spans on the edition text onto our text, letter by letter within each word."""
    a, b = words(edition_text), words(seed_text)
    if len(a) != len(b):
        stats['ayahs with a different word count'] += 1
        return []
    to_seed = {}
    for (oa, wa), (ob, wb) in zip(a, b):
        ca, cb = clusters(wa), clusters(wb)
        if [first_letter(EDITION_FORM, wa[s:e]) for s, e in ca] != [first_letter(SEED_FORM, wb[s:e]) for s, e in cb]:
            stats['words whose letters differ'] += 1
            continue
        for (s1, e1), (s2, e2) in zip(ca, cb):
            for i in range(s1, e1):
                to_seed[oa + i] = (ob + s2, ob + e2)
    out = []
    for s, e in spans:
        hit = [to_seed[i] for i in range(s, e) if i in to_seed]
        if not hit:
            stats['spans not placed'] += 1
            continue
        stats['spans placed'] += 1
        out.append((min(h[0] for h in hit), max(h[1] for h in hit)))
    return out


def heavy_lam_of_allah(text):
    """The pronounced lam of the Name of Allah (and of «ٱللَّهُمَّ») where it is heavy: unless the nearest vowel
    before it is a kasra (or a tanween, which meets the wasl with a kasra). At an ayah's start it is heavy."""
    out = []
    for off, w in words(text):
        i = w.find('\u0644\u0644\u0651')
        if i < 0:
            continue
        before = w[:i]
        if not (before == '' or before.endswith(('\u0671', '\u0622'))):  # «ٱللَّه» after a wasl, or «ءَآللَّه»
            continue
        j = i + 3
        while j < len(w) and w[j] in '\u064e\u064f\u0650\u0670':
            j += 1
        if w[j:j + 1] != '\u0647':
            continue
        rest = w[j + 1:]
        k = 0
        while k < len(rest) and is_mark(rest[k]):
            k += 1
        if rest[k:] not in ('', '\u0645') and not (rest[k:k + 1] == '\u0645' and all(is_mark(c) for c in rest[k + 1:])):
            continue
        # the nearest vowel before the doubled lam: inside the word, else at the end of the previous word
        prev = text[:off + i]
        vowel = 'start'
        for ch in reversed(prev):
            if ch in VOWEL:
                vowel = VOWEL[ch]
                break
        if vowel == 'i':
            continue
        lam = off + i + 1
        end = lam + 1
        while end < len(text) and is_mark(text[end]):
            end += 1
        out.append((lam, end))
    return out


def letter_end(text, i, stop):
    j = i + 1
    while j < stop and is_mark(text[j]):
        j += 1
    return j


def colour_runs(text, rule_spans, tafkheem):
    """Code point colour runs for one ayah from its rule spans (COLOUR_TABLE) and its tafkheem spans."""
    pieces = []
    for s, e, rule in rule_spans:
        for part, colour in COLOUR_TABLE[rule]:
            if part == 'all':
                pieces.append((s, e, colour))
            elif part == 'head':
                pieces.append((s, letter_end(text, s, e), colour))
            else:
                j = e - 1
                while j > s and (is_mark(text[j]) or text[j] == ' '):
                    j -= 1
                pieces.append((j, e, colour))
    qalqalah = [(s, e) for s, e, c in pieces if c == 'lightblue']
    for s, e in tafkheem:
        if not any(a <= s and e <= b for a, b in qalqalah):
            pieces.append((s, e, 'darkblue'))
    pieces += [(s, e, 'darkblue') for s, e in heavy_lam_of_allah(text)]
    cell = [None] * len(text)
    for s, e, colour in pieces:
        for i in range(s, e):
            if cell[i] is None or COLOURS.index(colour) < COLOURS.index(cell[i]):
                cell[i] = colour
    runs, i = [], 0
    while i < len(text):
        j = i
        while j < len(text) and cell[j] == cell[i]:
            j += 1
        if cell[i] is not None:
            runs.append((i, j, COLOURS.index(cell[i])))
        i = j
    return runs


def utf16_offsets(text):
    """Code point index -> UTF-16 code unit index (the Quran text is all in the BMP, but stay exact)."""
    out, n = [], 0
    for ch in text:
        out.append(n)
        n += 2 if ord(ch) > 0xFFFF else 1
    out.append(n)
    return out


def main():
    work = tempfile.mkdtemp(prefix='cpfair-')
    hashes = {}
    for rel in ('tajweed_classifier.py', 'tree.py'):
        hashes[rel] = sha256(fetch(work, rel))
    for rule in RULES:
        for part in ('start', 'end'):
            rel = f'rule_trees/{rule}.{part}.json'
            path = fetch(work, rel)
            hashes[rel] = sha256(path)
            # The classifier's own loader reads output/rule_trees/; we load the trees ourselves below.
    qws = {k: download(url, digest) for k, (url, digest) in QWS_FILES.items()}
    annotations = npm_json(qws['annotations'], 'uthmani-hafs.json')
    hukum = {r['id']: r['hukum'] for r in npm_json(qws['rules'], 'rules.json')['rules']}
    edition = json.loads(qws['edition'])['ayahs']
    sys.path.insert(0, work)
    from tajweed_classifier import label_ayah  # noqa: E402  (downloaded above)
    from tree import json2tree  # noqa: E402

    trees = {}
    for rule in RULES:
        trees[rule] = {part: json2tree(json.load(open(os.path.join(work, f'rule_trees/{rule}.{part}.json'))))
                       for part in ('start', 'end')}

    seed = sqlite3.connect(seed_path)
    rows = seed.execute('SELECT id, chapter_id, verse_number, text_uthmani FROM verses ORDER BY id').fetchall()
    basmala = rows[0][3].replace('\u0640', '') + ' '
    rule_index = {r: i for i, r in enumerate(RULES)}

    if os.path.exists(out_path):
        os.remove(out_path)
    out = sqlite3.connect(out_path)
    out.executescript('''
        CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
        CREATE TABLE verse_tajweed (verse_id INTEGER PRIMARY KEY, spans TEXT NOT NULL);
        CREATE TABLE verse_colours (verse_id INTEGER PRIMARY KEY, runs TEXT NOT NULL);
    ''')
    counts = {r: 0 for r in RULES}
    stats = {'spans placed': 0, 'spans not placed': 0, 'words whose letters differ': 0,
             'ayahs with a different word count': 0}
    for verse_id, surah, ayah, text in rows:
        keep = [i for i, ch in enumerate(text)
                if not (ch == '\u0640' and i + 1 < len(text) and text[i + 1] == '\u0670')
                and not (ch == ' ' and i + 1 < len(text) and text[i + 1] in WAQF)]
        proj = ''.join(text[i] for i in keep)
        pre = basmala if (ayah == 1 and surah not in (1, 9)) else ''
        result = label_ayah((surah, ayah, pre + proj, trees))
        u16 = utf16_offsets(text)
        spans, cp_spans = [], []
        for a in result['annotations']:
            s, e = a['start'] - len(pre), a['end'] - len(pre)
            if s < 0:
                continue
            start, end = keep[s], keep[e - 1] + 1
            spans.append((u16[start], u16[end], rule_index[a['rule']]))
            cp_spans.append((start, end, a['rule']))
            counts[a['rule']] += 1
        spans.sort()
        out.execute('INSERT INTO verse_tajweed VALUES (?, ?)',
                    (verse_id, ','.join(f'{s}.{e}.{r}' for s, e, r in spans)))
        key = f'{surah}:{ayah}'
        taf = [(sp[0], sp[1]) for sp in annotations['spans'].get(key, [])
               if hukum.get(annotations['ruleIds'][sp[2]], '').startswith(TAFKHEEM)]
        placed = place_spans(edition[key], text, taf, stats) if taf else []
        runs = colour_runs(text, cp_spans, placed)
        out.execute('INSERT INTO verse_colours VALUES (?, ?)',
                    (verse_id, ','.join(f'{u16[s]}.{u16[e]}.{c}' for s, e, c in runs)))

    meta = {
        'source': 'cpfair/quran-tajweed (data CC BY 4.0), classifier run on text_uthmani',
        'commit': COMMIT,
        'files_sha256': json.dumps(hashes, sort_keys=True),
        'seed_sha256': sha256(seed_path),
        'rules': json.dumps(RULES),
        'counts': json.dumps(counts),
        'colours': json.dumps(COLOURS),
        'tafkheem_source': f'quran.ws tajwid-annotations 0.1.0 and tajwid-rules 0.1.0 (CC BY 4.0), edition at {QWS_COMMIT}',
        'tafkheem_placement': json.dumps(stats),
    }
    out.executemany('INSERT INTO meta VALUES (?, ?)', meta.items())
    out.commit()
    out.execute('VACUUM')
    out.close()
    print(f'{len(rows)} ayahs, {sum(counts.values())} spans -> {out_path}')
    print(json.dumps(counts))
    print('tafkheem placement:', json.dumps(stats))


if __name__ == '__main__':
    main()
