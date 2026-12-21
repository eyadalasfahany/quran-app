"""Build apps/mobile/src/features/worship-guide/data/sourceTexts.ts from Ibn Baz's official site (ADR 0126).

Every step of the Hajj, Umrah and fasting guides quotes a passage from a page on binbaz.org.sa, whose footer reads
«جميع الحقوق محفوظة والنقل متاح لكل مسلم بشرط ذكر المصدر». The passage is copied from the page's text exactly: the
script only removes markup (tags, footnote markers) and decodes HTML entities. It never writes a word itself.

Checks, any failure stops the build:
- each page's canonical URL and title match what is recorded below (a bare id on the site can open another fatwa);
- each page's article text still hashes to its pin (a changed page must be read and approved again);
- each quote is cut between a start and an end anchor that each occur exactly once in its page;
- a quote stays inside one paragraph, and holds no Quran (the site marks it with `aaya` spans; the guides show no
  Quran text, ADR 0014 and ADR 0101 §2) and no `arabisque` glyph (a private-use character drawn by the site's font).

Usage: python -I tools/worship-guide/build_sources.py <cache-dir>
Pages missing from <cache-dir> are downloaded into it first, as <page-id>.html.
"""

from __future__ import annotations

import hashlib
import html
import json
import re
import sys
import urllib.request
from pathlib import Path

OUT = Path(__file__).resolve().parents[2] / 'apps/mobile/src/features/worship-guide/data/sourceTexts.ts'

SITE = 'https://binbaz.org.sa'

# id: (path on the site, the page's own title, sha256 of its article text)
PAGES = {
    'umrah': (
        '/articles/196/%D8%A7%D8%B9%D9%85%D8%A7%D9%84-%D9%85%D9%86%D8%A7%D8%B3%D9%83-%D8%A7%D9%84%D8%B9%D9%85%D8%B1%D8%A9',
        'أعمال مناسك العمرة',
        '9319ac64b392dce9efb1e94dd077ad934f30a6f7484e15647b167143bb085269',
    ),
    'hajj': (
        '/articles/180/%D8%AA%D9%88%D8%B5%D9%8A%D8%A7%D8%AA-%D9%84%D9%84%D8%AD%D8%AC%D8%A7%D8%AC-%D9%88%D8%BA%D9%8A%D8%B1%D9%87%D9%85',
        'توصيات للحجاج وغيرهم',
        '8bb2cc3ac83a543b39fbf908ddb0dc96289aefbd7ae3e64c92714fb1476a1bd4',
    ),
    'hilal': (
        '/fatwas/10439/%D8%AB%D8%A8%D9%88%D8%AA-%D8%A7%D9%84%D8%B4%D9%87%D8%B1-%D8%A8%D8%B1%D9%88%D9%8A%D8%A9-%D8%A7%D9%84%D9%87%D9%84%D8%A7%D9%84-%D8%A7%D9%88-%D8%A7%D9%83%D9%85%D8%A7%D9%84-%D8%A7%D9%84%D8%B9%D8%AF%D8%A9',
        'ثبوت الشهر برؤية الهلال أو إكمال العدة',
        '9f5132619ad5e9b5a6dd582986d395ced0f31ea3178ed3aec2c4924412bcd6ec',
    ),
    'niyyah': (
        '/fatwas/22785/%D9%85%D8%AA%D9%89-%D9%88%D9%83%D9%8A%D9%81-%D9%8A%D9%83%D9%88%D9%86-%D8%AA%D8%A8%D9%8A%D9%8A%D8%AA-%D9%86%D9%8A%D8%A9-%D8%A7%D9%84%D8%B5%D9%88%D9%85',
        'متى وكيف يكون تبييت نية الصوم؟',
        'dd26eccceb7002b2706cdaf075805b937c2fa7fbfd7723e15ed888171d346a45',
    ),
    'suhur': (
        '/fatwas/11959/%D9%87%D9%84-%D9%8A%D8%AC%D9%88%D8%B2-%D8%AA%D9%86%D8%A7%D9%88%D9%84-%D8%A7%D9%84%D8%B3%D8%AD%D9%88%D8%B1-%D9%85%D8%B9-%D8%A7%D8%B0%D8%A7%D9%86-%D8%A7%D9%84%D9%81%D8%AC%D8%B1',
        'هل يجوز تناول السحور مع أذان الفجر؟',
        'bf2889c7342cf88b0c4b710de221b1f1bda4294ef29fe83c5a1a161e6cbdef47',
    ),
    'imsak': (
        '/fatwas/12006/%D8%AD%D9%83%D9%85-%D8%B5%D9%8A%D8%A7%D9%85-%D9%85%D9%86-%D8%B3%D9%85%D8%B9-%D8%A7%D8%B0%D8%A7%D9%86-%D8%A7%D9%84%D9%81%D8%AC%D8%B1-%D9%88%D8%A7%D8%B3%D8%AA%D9%85%D8%B1-%D9%81%D9%8A-%D8%A7%D9%84%D8%A7%D9%83%D9%84',
        'حكم صيام من سمع أذان الفجر واستمر في الأكل',
        '32718a5779ebe19a167ea539c5e494ddfc988be2fee8c412002ce6d2abd1dbf5',
    ),
    'insult': (
        '/fatwas/12263/%D9%87%D9%84-%D8%A7%D9%84%D8%BA%D9%8A%D8%A8%D8%A9-%D8%AA%D9%81%D8%B7%D8%B1-%D8%A7%D9%84%D8%B5%D8%A7%D9%89%D9%85%C2%A0',
        'هل الغيبة تفطر الصائم؟',
        'efc2aeb050deb350d97fe643a4f194711588077c4cf929b56e098b38aebe0fa9',
    ),
    'iftar': (
        '/fatwas/22805/%D8%AD%D9%83%D9%85-%D8%A7%D9%84%D8%A7%D9%81%D8%B7%D8%A7%D8%B1-%D8%B9%D9%84%D9%89-%D8%BA%D9%8A%D8%B1-%D8%A7%D9%84%D8%AA%D9%85%D8%B1-%D8%A7%D9%88-%D8%A7%D9%84%D9%85%D8%A7%D8%A1',
        'حكم الإفطار على غير التمر أو الماء',
        '6fa1ff215d5ff19842cf8897eb052552b460ad90a2f7fd7ad7f7df61a124c95a',
    ),
}

# quote id: (page id, start anchor, end anchor). The quote runs from the start of the first through the end of the last.
QUOTES = {
    'umrah-ihram': ('umrah', 'ثم ينوي الدخول في النسك بقلبه', 'لحديث ضباعة بنت الزبير رضي الله عنها.'),
    'umrah-tawaf': ('umrah', 'يجعل البيت عن يساره ويطوف به سبعة أشواط', 'لأن ذلك لم ينقل عن النبي ﷺ.'),
    'umrah-tawaf-rakahs': ('umrah', 'ثم يصلي ركعتين خلف المقام إن تيسر', 'صلاهما في أي موضع من المسجد.'),
    'umrah-sai': ('umrah', 'ثم ينزل فيمشي في موضع مشيه', 'ولاسيما عند الحاجة.'),
    'umrah-halq': ('umrah', 'فإذا كمل السعي يحلق الرجل رأسه', 'وتأخذ منه قدر أنملة فأقل'),
    'umrah-after': ('umrah', 'فإذا فعل المحرم ما ذكر فقد تمت عمرته', 'وحل له كل شيء حرم عليه بالإحرام.'),
    'hajj-ihram': ('hajj', 'ويستحب للمسلم عند إحرامه بالحج', 'فصارت قارنة بين الحج والعمرة.'),
    'hajj-mina': ('hajj', 'فدل ذلك على أن السنة لمن أراد الحج', 'للطواف بالكعبة طواف الوداع.'),
    'hajj-arafah': ('hajj', 'ثم إنه ﷺ صلى بالناس الظهر والعصر', 'وأن يكونوا مفطرين لا صائمين'),
    'hajj-muzdalifah': ('hajj', 'ثم إن رسول الله ﷺ بعد الغروب توجه ملبيًا إلى مزدلفة', 'ولا حاجة إلى أن يتوجه إلى موقف النبي ﷺ.'),
    'hajj-aqabah': ('hajj', 'ثم إنه ﷺ بعد ما أسفر جدًا', 'فرماها بسبع حصيات يكبر مع كل حصاة'),
    'hajj-hady': ('hajj', 'فعلم بهذا أن السنة للحجاج', 'ثم يحلقوا أو يقصروا.'),
    'hajj-halq': ('hajj', 'والحلق أفضل من التقصير', 'ومرة واحدة للمقصرين.'),
    'hajj-ifadah': ('hajj', 'وبذلك حصل للحاج التحلل الأول', 'حرُم عليه بالإحرام حتى النساء.'),
    'hajj-sai': ('hajj', 'أما إن كان الحاج مفردًا أو قارنًا', 'وجب عليه أن يسعى مع طواف الإفاضة.'),
    'hajj-tashreeq': ('hajj', 'فعلم من ذلك أن السنة للحاج أن يفعل كفعله', 'ولا يقف بعد رمي الثالثة.'),
    'hajj-wada': ('hajj', 'ومتى أراد الحاج السفر إلى بلاده', 'أجزأه عن الوداع؛ لعموم الحديثين المذكورين.'),
    'siyam-hilal': ('hilal', 'والمقصود أنه يصام بالرؤية ويفطر بالرؤية', 'أما إذا ثبتت الرؤية فالحمد لله.'),
    'siyam-niyyah': ('niyyah', 'واجب عليه الأعمال بالنيات', 'اليوم مستقل، هذا الصواب.'),
    'siyam-suhur': ('suhur', 'السنة تأخير السحور لآخر الليل', 'قال: قدر خمسين آية.'),
    'siyam-imsak': ('imsak', 'فإذا سمع الأذان وعلم أنه يؤذن على الفجر', 'وجاز له الأكل والشرب حتى يتبين له الفجر.'),
    'siyam-insult': ('insult', 'وهكذا النميمة والسب والشتم والكذب', 'والأحاديث في هذا المعنى كثيرة.'),
    'siyam-iftar': ('iftar', 'ما تيسّر، لكن بالتمر أفضل', 'وإن أفطر بالخبز أو غيره؛ فلا بأس.'),
}

QURAN = '\ue000'  # stands in for an `aaya` span, so a quote that crosses one fails
GLYPH = '\ue001'  # stands in for an `arabisque` span


def fetch(path: str, dest: Path) -> None:
    request = urllib.request.Request(SITE + path, headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(request, timeout=60) as response:
        dest.write_bytes(response.read())


def article(page_id: str, raw: str) -> str:
    path, title, _ = PAGES[page_id]
    canonical = re.search(r'<link rel="canonical" href="([^"]+)"', raw)
    if not canonical or canonical.group(1) != SITE + path:
        sys.exit(f'{page_id}: the canonical URL is {canonical and canonical.group(1)}, expected {SITE + path}')
    heading = re.search(r'<h1 class="article-title[^"]*">\s*(.*?)\s*</h1>', raw, re.S)
    if not heading or html.unescape(heading.group(1)) != title:
        sys.exit(f'{page_id}: the page title is {heading and heading.group(1)!r}, expected {title!r}')

    start = raw.index('>', raw.index('class="article-content"')) + 1
    depth = 1
    for tag in re.finditer(r'<(/?)div\b', raw[start:]):
        depth += -1 if tag.group(1) else 1
        if depth == 0:
            break
    else:
        sys.exit(f'{page_id}: the article has no closing </div>')
    body = raw[start:start + tag.start()]
    footnotes = body.find('<section')
    if footnotes >= 0:
        body = body[:footnotes]
    body = re.sub(r'<sup data-footnote-id[^>]*>.*?</sup>', '', body, flags=re.S)
    body = re.sub(r'<span class="aaya">.*?</span>', QURAN, body, flags=re.S)
    body = re.sub(r'<span class="arabisque">.*?</span>', GLYPH, body, flags=re.S)
    body = re.sub(r'<br\s*/?>', '\n', body)
    body = re.sub(r'</?(?:div|p)\b[^>]*>', '\n', body)
    body = re.sub(r'<[^>]+>', '', body)
    return html.unescape(body)


def once(text: str, anchor: str, quote_id: str) -> int:
    count = text.count(anchor)
    if count != 1:
        sys.exit(f'{quote_id}: the anchor {anchor!r} occurs {count} times, expected once')
    return text.index(anchor)


def main() -> None:
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    cache = Path(sys.argv[1])
    cache.mkdir(parents=True, exist_ok=True)

    texts: dict[str, str] = {}
    failed_pins = []
    for page_id, (path, _, pin) in PAGES.items():
        dest = cache / f'{page_id}.html'
        if not dest.exists():
            fetch(path, dest)
        texts[page_id] = article(page_id, dest.read_text(encoding='utf-8'))
        digest = hashlib.sha256(texts[page_id].encode('utf-8')).hexdigest()
        if digest != pin:
            failed_pins.append(f'{page_id}: article text sha256 is {digest}, pinned {pin}')
    if failed_pins:
        sys.exit('\n'.join(failed_pins))

    quotes = {}
    for quote_id, (page_id, first, last) in QUOTES.items():
        text = texts[page_id]
        start = once(text, first, quote_id)
        end = once(text, last, quote_id) + len(last)
        if end <= start:
            sys.exit(f'{quote_id}: the end anchor comes before the start anchor')
        quote = text[start:end]
        if '\n' in quote:
            sys.exit(f'{quote_id}: the quote crosses a paragraph')
        if QURAN in quote:
            sys.exit(f'{quote_id}: the quote holds Quran text')
        if GLYPH in quote:
            sys.exit(f'{quote_id}: the quote holds a private-use glyph')
        quotes[quote_id] = {'arabic': quote, 'page': page_id}

    lines = [
        '// Generated by tools/worship-guide/build_sources.py (ADR 0126). Do not edit.',
        '// Passages copied exactly from pages on binbaz.org.sa; only markup removed.',
        'export type SourcePage = { title: string; url: string };',
        '',
        'export const SOURCE_PAGES = {',
    ]
    for page_id, (path, title, _) in PAGES.items():
        lines.append(f'  {json.dumps(page_id)}: {{ title: {json.dumps(title, ensure_ascii=False)}, url: {json.dumps(SITE + path)} }},')
    lines += [
        '} as const satisfies Record<string, SourcePage>;',
        '',
        'export type SourcePageId = keyof typeof SOURCE_PAGES;',
        '',
        'export type SourceQuote = { arabic: string; page: SourcePageId };',
        '',
        'export const SOURCE_QUOTES = {',
    ]
    for quote_id, quote in quotes.items():
        lines.append(f'  {json.dumps(quote_id)}: {{')
        lines.append(f'    arabic: {json.dumps(quote["arabic"], ensure_ascii=False)},')
        lines.append(f'    page: {json.dumps(quote["page"])},')
        lines.append('  },')
    lines += [
        '} as const satisfies Record<string, SourceQuote>;',
        '',
        'export type SourceQuoteId = keyof typeof SOURCE_QUOTES;',
        '',
    ]
    OUT.write_text('\n'.join(lines), encoding='utf-8', newline='\n')
    print(f'wrote {OUT}: {len(quotes)} quotes from {len(PAGES)} pages')


if __name__ == '__main__':
    main()
