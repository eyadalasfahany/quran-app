"""Builds apps/api/resources/riwayah-text from the King Fahd Complex packages published on Fanar (ADR 0100).

usage: python3 -I build.py <packages folder with hafs/ shubah/ warsh/ qalun/>

The Complex's JSON and font files are copied byte for byte. `ayah-map.json` holds numbers only: for every ayah of a
riwayah, the Hafs ayahs it covers, and for every word the Hafs word it equals (0 when the wording or the spelling
differs). The map comes from aligning the texts word by word; nothing in it is typed by hand.
"""
import collections, difflib, glob, hashlib, json, pathlib, re, shutil, sys, unicodedata

SRC = pathlib.Path(sys.argv[1])
OUT = pathlib.Path(__file__).resolve().parents[2] / 'apps/api/resources/riwayah-text'
PACKAGES = {
    'shubah': ('unicode-uthmanic-font-shubah-narration', 'uthmanic_shuba_v20.ttf'),
    'warsh': ('unicode-uthmanic-font-warsh-narration', 'uthmanic_warsh_v21.ttf'),
    'qalun': ('unicode-uthmanic-font-qaloun-narration', 'uthmanic_qaloun_v21.ttf'),
}
# The ayah mark that ends each stored text: a no-break space and a glyph, or digits, as the Complex wrote it.
MARK = re.compile('^(.*?)(\u00a0?[\ufc00-\ufdff]|\u00a0[\u0660-\u0669]+)$', re.S)
PAUSE = re.compile('[\u06d6-\u06db\u06de\u06e9\u200f]')
SAME = {'\u0640': '', '\u0621': '', '\u0671': '\u0627', '\u0649': '\u064a', '\u06cc': '\u064a', '\u06a7': '\u0642',
        '\u06a2': '\u0641', '\u066f': '\u0642', '\u06a1': '\u0641', '\u06ba': '\u0646'}


def one(folder, name):
    found = glob.glob(str(SRC / folder / '**' / name), recursive=True)
    assert len(found) == 1, (folder, name, found)
    return pathlib.Path(found[0])


def rows(folder):
    return json.loads(one(folder, '*.json').read_text(encoding='utf-8-sig'))


def words(text):
    return [w for w in re.split('[ \u00a0]+', text) if any(unicodedata.category(c) == 'Lo' for c in w)]


def skeleton(word):
    letters = (c for c in unicodedata.normalize('NFD', word) if '\u0621' <= c <= '\u064a' or c in SAME)
    return ''.join(SAME.get(c, c) for c in letters)


def spelled(word):
    return unicodedata.normalize('NFC', PAUSE.sub('', word))


def body(text):
    found = MARK.match(text)
    return found[1] if found else text


def by_surah(folder):
    out = collections.defaultdict(list)
    for row in rows(folder):
        for position, word in enumerate(words(body(row['aya_text'])), 1):
            out[int(row.get('sura_no', row.get('sora')))].append((int(row['aya_no']), position, skeleton(word), spelled(word)))
    return out


hafs, manifest, maps = by_surah('hafs'), {}, {}
for key, (slug, font) in PACKAGES.items():
    text, face = one(key, '*.json'), one(key, font)
    shutil.copyfile(text, OUT / f'{key}.json')
    shutil.copyfile(face, OUT / f'{key}.ttf')
    data = rows(key)
    assert all(MARK.match(r['aya_text']) for r in data)
    manifest[key] = {
        'package': slug, 'package_version': '1.0.0', 'ayahs': len(data),
        'text': {'file': f'{key}.json', 'source_name': text.name, 'bytes': text.stat().st_size, 'sha256': hashlib.sha256(text.read_bytes()).hexdigest()},
        'font': {'file': f'{key}.ttf', 'source_name': face.name, 'bytes': face.stat().st_size, 'sha256': hashlib.sha256(face.read_bytes()).hexdigest()},
    }
    maps[key], same, total = {}, 0, 0
    for surah, mine in by_surah(key).items():
        theirs, link, twin = hafs[surah], collections.defaultdict(set), {}
        matcher = difflib.SequenceMatcher(None, [w[2] for w in theirs], [w[2] for w in mine], False)
        for op, i1, i2, j1, j2 in matcher.get_opcodes():
            if op == 'equal' or (op == 'replace' and i2 - i1 == j2 - j1):
                for i, j in zip(range(i1, i2), range(j1, j2)):
                    link[mine[j][0]].add(theirs[i][0])
                    if theirs[i][3] == mine[j][3]:
                        twin[mine[j][:2]] = theirs[i][:2]
        entries = []
        for ayah in sorted({w[0] for w in mine}):
            covered = sorted(link[ayah])
            assert covered == list(range(covered[0], covered[-1] + 1)), (key, surah, ayah)
            equal = [twin.get((ayah, w[1])) for w in mine if w[0] == ayah]
            same, total = same + sum(e is not None for e in equal), total + len(equal)
            entries.append([covered[0], covered[-1], [0 if e is None else (e[0] - covered[0]) * 1000 + e[1] for e in equal]])
        assert all(a[0] <= b[0] and a[1] <= b[1] for a, b in zip(entries, entries[1:]))
        reached = {a for v in link.values() for a in v}
        missed = {w[0] for w in theirs} - reached
        assert not missed or (surah == 1 and missed == {1} and key != 'shubah'), (key, surah, missed)
        maps[key][str(surah)] = entries
    print(key, 'ayahs', len(data), 'words', total, 'spelled as in Hafs', same)

(OUT / 'manifest.json').write_text(json.dumps({
    'publisher': "King Fahd Glorious Qur'an Printing Complex", 'via': 'https://cms.itqan.dev', 'license': 'CC BY-NC-ND 4.0',
    'riwayat': manifest}, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
(OUT / 'ayah-map.json').write_text(json.dumps(maps, separators=(',', ':')) + '\n')
