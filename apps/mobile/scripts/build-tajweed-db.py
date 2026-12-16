#!/usr/bin/env python3
"""Builds assets/db/tajweed.db: tajweed rule spans for every ayah of the bundled Tanzil seed (ADR 0121).

The rules come from cpfair/quran-tajweed (data CC BY 4.0), pinned to one commit. Its classifier and decision
trees are downloaded at build time (the repository has no code licence, so nothing of it is copied into ours)
and run on the seed's own `verses.text_uthmani`.

The trees were built on a 2017 Tanzil copy. Each ayah is classified as a copy with three differences reconciled,
and every offset is mapped back onto our text, which is never changed (non-negotiable #1):
  1. the tatweel before a superscript alef (U+0640 U+0670) is skipped;
  2. the space before a waqf mark (U+06D6..U+06DC) is skipped;
  3. ayah 1 of a surah other than 1 and 9 is read after the basmala, as in the 2017 copy.

Output tables:
  meta(key TEXT PRIMARY KEY, value TEXT)        source, commit, file hashes, seed hash, rule list
  verse_tajweed(verse_id INTEGER PRIMARY KEY, spans TEXT NOT NULL)
    spans = "start.end.rule" joined by ","; offsets are UTF-16 code units into text_uthmani (what JS strings
    index), end exclusive; rule is an index into meta.rules.

Usage: python3 scripts/build-tajweed-db.py [seed.db] [out.db]
"""
import glob
import hashlib
import json
import os
import sqlite3
import sys
import tempfile
import urllib.request

COMMIT = '496f71cd191da00fa2a37ded79dbbddb033bb0ad'
RAW = f'https://raw.githubusercontent.com/cpfair/quran-tajweed/{COMMIT}'
RULES = ['madd_6', 'madd_muttasil', 'madd_munfasil', 'madd_246', 'madd_2', 'ghunnah', 'ikhfa', 'ikhfa_shafawi', 'iqlab',
         'idghaam_ghunnah', 'idghaam_shafawi', 'qalqalah', 'hamzat_wasl', 'lam_shamsiyyah', 'silent',
         'idghaam_no_ghunnah', 'idghaam_mutajanisayn', 'idghaam_mutaqaribayn']
WAQF = {chr(c) for c in range(0x06D6, 0x06DD)}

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
    ''')
    counts = {r: 0 for r in RULES}
    for verse_id, surah, ayah, text in rows:
        keep = [i for i, ch in enumerate(text)
                if not (ch == '\u0640' and i + 1 < len(text) and text[i + 1] == '\u0670')
                and not (ch == ' ' and i + 1 < len(text) and text[i + 1] in WAQF)]
        proj = ''.join(text[i] for i in keep)
        pre = basmala if (ayah == 1 and surah not in (1, 9)) else ''
        result = label_ayah((surah, ayah, pre + proj, trees))
        u16 = utf16_offsets(text)
        spans = []
        for a in result['annotations']:
            s, e = a['start'] - len(pre), a['end'] - len(pre)
            if s < 0:
                continue
            start, end = keep[s], keep[e - 1] + 1
            spans.append((u16[start], u16[end], rule_index[a['rule']]))
            counts[a['rule']] += 1
        spans.sort()
        out.execute('INSERT INTO verse_tajweed VALUES (?, ?)',
                    (verse_id, ','.join(f'{s}.{e}.{r}' for s, e, r in spans)))

    meta = {
        'source': 'cpfair/quran-tajweed (data CC BY 4.0), classifier run on text_uthmani',
        'commit': COMMIT,
        'files_sha256': json.dumps(hashes, sort_keys=True),
        'seed_sha256': sha256(seed_path),
        'rules': json.dumps(RULES),
        'counts': json.dumps(counts),
    }
    out.executemany('INSERT INTO meta VALUES (?, ?)', meta.items())
    out.commit()
    out.execute('VACUUM')
    out.close()
    print(f'{len(rows)} ayahs, {sum(counts.values())} spans -> {out_path}')
    print(json.dumps(counts))


if __name__ == '__main__':
    main()
