<?php

declare(strict_types=1);

use App\Domains\Hadith\Exceptions\HadithSourceFormatException;
use App\Domains\Hadith\Import\Records\OpenItiFootnoteMarker;
use App\Domains\Hadith\Import\Records\OpenItiParsedCollection;
use App\Domains\Hadith\Services\OpenItiCollectionParser;

/*
| OpenItiCollectionParser (plan hadith-musnad-ahmad §2, §3; ADR 0112). Fixtures are placeholders only: «FIXTURE text N — not
| a hadith». Arabic appears only in the markers the source uses.
*/

/**
 * The ahmad entry of config hadith.openiti_collections, written out here so the parser is tested without the app.
 *
 * @return array<string, mixed>
 */
function openitiAhmadConfig(): array
{
    return [
        'title_ar' => 'FIXTURE title — not a book',
        'author_ar' => 'FIXTURE author',
        'edition' => 'FIXTURE edition',
        'unit' => '/^# (?<mark>(?:(?:\(•\)|[*•°]) ?)*)(?:(?<dots>\. \. \/) ?)?(?<n>[0-9]+)(?:، (?<n2>[0-9]+))?(?: ?\/ ?(?<sub>[0-9]+))?(?: ms[0-9]+)? ?-/u',
        'book' => '/^### \| (?<t>.+)$/u',
        'chapter' => '/^### \|\| (?<t>.+)$/u',
        'chapter_fold' => '/^### \|\|\|+ (?<t>.+)$/u',
        'transparent' => '/^# (?:PageV[0-9]+P[0-9]+\s*)+$/u',
        'excluded' => null,
        'footnote_max' => 10,
    ];
}

/**
 * @param  list<string>  $lines
 */
function openitiBytes(array $lines): string
{
    return implode("\n", $lines)."\n";
}

/**
 * A second, deliberately simple implementation of the text rules, used only by the round-trip check: it strips the
 * prefixes, removes the page and milestone tokens, joins the lines and keeps the footnote markers. Hadith grouping uses the
 * same unit and transparent patterns; the text itself is computed here, not by the parser.
 *
 * @param  array<string, mixed>  $config
 * @return list<string> one reference text per hadith, in file order
 */
const REFERENCE_STRIP = '/ ?(?:PageV[0-9]+P[0-9]+|ms[0-9]+|<\/?(?:div|span)(?:\s[^>]*)?>)/u';

function openitiReferenceTexts(string $bytes, array $config): array
{
    $texts = [];
    $current = null;
    $pageBreak = false;
    $started = false;
    $lead = null;

    foreach (explode("\n", rtrim($bytes, "\n")) as $line) {
        if (preg_match($config['transparent'], $line) === 1) {
            $pageBreak = $current !== null || $lead !== null;

            continue;
        }

        if (preg_match($config['unit'], $line, $match) === 1) {
            $head = substr($line, strlen($match[0]));

            if ($lead !== null) {
                $cleanLead = trim((string) preg_replace(REFERENCE_STRIP, '', $lead), " \t\n\r\x0B\f");
                $end = mb_substr($cleanLead, -1);
                $head = $lead.(in_array($end, ['.', "\u{061F}", '!', ':', "\u{00BB}", '"'], true) ? "\n" : ' ').ltrim($head, " \t\n\r\x0B\f");
                $lead = null;
            }

            $texts[] = $head;
            $current = array_key_last($texts);
            $pageBreak = false;

            continue;
        }

        if (str_starts_with($line, '###')) {
            $started = true;
            $current = null;
            $pageBreak = false;

            continue;
        }

        if (! str_starts_with($line, '# ') && ! str_starts_with($line, '~~')) {
            continue;
        }

        if (trim((string) preg_replace('/<\/?(?:div|span)(?:\s[^>]*)?>/u', '', substr($line, 2)), " \t\n\r\x0B\f") === '' && substr($line, 2) !== '') {
            continue;
        }

        $separator = str_starts_with($line, '~~') || $pageBreak ? ' ' : "\n";
        $pageBreak = false;

        if ($current === null) {
            if ($started) {
                $lead = $lead === null ? substr($line, 2) : $lead.$separator.substr($line, 2);
            }

            continue;
        }

        $texts[$current] .= $separator.substr($line, 2);
    }

    return array_map(
        static fn (string $text): string => trim((string) preg_replace(REFERENCE_STRIP, '', $text), " \t\n\r\x0B\f"),
        $texts,
    );
}

/**
 * Puts each removed footnote marker back at its recorded offset (rightmost first, so earlier offsets stay valid).
 *
 * @param  list<OpenItiFootnoteMarker>  $footnotes
 */
function openitiReinsert(string $text, array $footnotes): string
{
    foreach (array_reverse($footnotes) as $footnote) {
        $number = $footnote->number;
        $offset = $footnote->offset;
        $before = $offset === 0 ? '' : mb_substr($text, $offset - 1, 1);
        $insert = ($offset === 0 || $before === "\n") ? '('.$number.') ' : ' ('.$number.')';
        $text = mb_substr($text, 0, $offset).$insert.mb_substr($text, $offset);
    }

    return $text;
}

function openitiParse(array $lines, ?array $config = null): OpenItiParsedCollection
{
    return (new OpenItiCollectionParser)->parse(openitiBytes($lines), $config ?? openitiAhmadConfig());
}

/*
| Head forms (plan §2: every form the ahmad unit pattern accepts).
*/

it('reads every hadith head form of the ahmad unit pattern', function (): void {
    $parsed = openitiParse([
        '### | FIXTURE book 1',
        '# 1 - FIXTURE text 1 — not a hadith',
        '# * 2 - FIXTURE text 2 — not a hadith',
        '# (•) 3 - FIXTURE text 3 — not a hadith',
        '# ° • 4 - FIXTURE text 4 — not a hadith',
        '# *5 - FIXTURE text 5 — not a hadith',
        '# 6 ms12 - FIXTURE text 6 — not a hadith',
        '# 7 - FIXTURE text 7 — not a hadith',
        '# . . / 1 - FIXTURE text 7.1 — not a hadith',
        '# 8 /2 - FIXTURE text 8.2 — not a hadith',
        '# 9، 10 - FIXTURE text 9 and 10 — not a hadith',
    ]);

    $numbers = array_map(static fn ($hadith): string => $hadith->hadithNumber, $parsed->hadiths);
    $marks = array_map(static fn ($hadith): ?string => $hadith->mark, $parsed->hadiths);

    expect($numbers)->toBe(['1', '2', '3', '4', '5', '6', '7', '7/1', '8/2', '9'])
        ->and($marks)->toBe([null, '*', '(•)', '° •', '*', null, null, null, null, null])
        ->and($parsed->hadiths[9]->numberFirst)->toBe(9)
        ->and($parsed->hadiths[9]->numberLast)->toBe(10)
        ->and($parsed->hadiths[0]->numberFirst)->toBeNull()
        ->and($parsed->hadiths[0]->textAr)->toBe('FIXTURE text 1 — not a hadith')
        ->and($parsed->hadiths[7]->textAr)->toBe('FIXTURE text 7.1 — not a hadith');
});

it('takes the head number from the line and starts the body after the dash', function (): void {
    $parsed = openitiParse(['### | FIXTURE book 1', '# 12 - FIXTURE text one']);

    expect($parsed->hadiths[0]->hadithNumber)->toBe('12')
        ->and($parsed->hadiths[0]->textAr)->toBe('FIXTURE text one')
        ->and($parsed->hadiths[0]->sourceLine)->toBe(2)
        ->and($parsed->hadiths[0]->position)->toBe(1);
});

it('reads a head whose body starts on the lines after it (test-only config)', function (): void {
    $config = [
        'unit' => '/^### \| (?<n>[0-9]+) -/u',
        'book' => '/^### \$ (?<t>.+)$/u',
        'chapter' => '/^### \|\| (?<t>.+)$/u',
        'transparent' => null,
        'excluded' => null,
    ];
    $parsed = openitiParse([
        '### $ FIXTURE book 1',
        '### | 1 -',
        '# FIXTURE line one',
        '# FIXTURE line two',
    ], $config);

    expect($parsed->hadiths)->toHaveCount(1)
        ->and($parsed->hadiths[0]->hadithNumber)->toBe('1')
        ->and($parsed->hadiths[0]->textAr)->toBe("FIXTURE line one\nFIXTURE line two");
});

it('numbers an occurrence per hadith number and keeps the file order as position', function (): void {
    $parsed = openitiParse(['### | FIXTURE book 1', '# 1 - FIXTURE a', '# 2 - FIXTURE b', '# 1 - FIXTURE c']);

    expect(array_map(static fn ($hadith): int => $hadith->occurrence, $parsed->hadiths))->toBe([1, 1, 2])
        ->and(array_map(static fn ($hadith): int => $hadith->position, $parsed->hadiths))->toBe([1, 2, 3]);
});

/*
| Structure: books, chapters, folds, the page and milestone lines, excluded blocks, other headings, the preface.
*/

it('attaches hadiths to the current book and chapter, and skips folded headings', function (): void {
    $parsed = openitiParse([
        '### | FIXTURE book 1',
        '### || FIXTURE chapter 1',
        '# 1 - FIXTURE text 1',
        '### ||| FIXTURE folded heading',
        '# 2 - FIXTURE text 2',
        '### | FIXTURE book 2',
        '# 3 - FIXTURE text 3',
    ]);

    expect($parsed->books)->toHaveCount(2)
        ->and($parsed->books[1]->titleAr)->toBe('FIXTURE book 2')
        ->and($parsed->books[1]->position)->toBe(1)
        ->and($parsed->chapters)->toHaveCount(1)
        ->and($parsed->chapters[0]->bookKey)->toBe(0)
        ->and($parsed->hadiths[0]->chapterKey)->toBe(0)
        ->and($parsed->hadiths[1]->chapterKey)->toBe(0)
        ->and($parsed->hadiths[1]->bookKey)->toBe(0)
        ->and($parsed->hadiths[2]->chapterKey)->toBeNull()
        ->and($parsed->hadiths[2]->bookKey)->toBe(1)
        ->and($parsed->implicitBook)->toBeFalse()
        ->and($parsed->otherHeadingLines)->toBe([]);
});

it('joins a hadith across a page heading with one space', function (): void {
    $parsed = openitiParse([
        '### | FIXTURE book 1',
        '# 1 - FIXTURE first part',
        '# PageV12P3',
        '# FIXTURE second part ms7: and tail',
    ]);

    expect($parsed->hadiths[0]->textAr)->toBe('FIXTURE first part FIXTURE second part: and tail');
});

it('joins two paragraphs with a newline when no page heading is between them', function (): void {
    $parsed = openitiParse(['### | FIXTURE book 1', '# 1 - FIXTURE first part', '# FIXTURE second part']);

    expect($parsed->hadiths[0]->textAr)->toBe("FIXTURE first part\nFIXTURE second part");
});

it('joins a continuation line to the previous line with one space and drops the ~~ marker', function (): void {
    $parsed = openitiParse(['### | FIXTURE book 1', '# 1 - FIXTURE first', '~~FIXTURE continued', '# FIXTURE next']);

    expect($parsed->hadiths[0]->textAr)->toBe("FIXTURE first FIXTURE continued\nFIXTURE next");
});

it('drops a page marker line on its own without ending the hadith', function (): void {
    $parsed = openitiParse(['### | FIXTURE book 1', '# 1 - FIXTURE one', '# PageV4P1', '~~FIXTURE two']);

    expect($parsed->hadiths)->toHaveCount(1)
        ->and($parsed->hadiths[0]->textAr)->toBe('FIXTURE one FIXTURE two');
});

it('removes page and milestone tokens with the space before them', function (): void {
    $parsed = openitiParse(['### | FIXTURE book 1', '# 1 - FIXTURE word ms12: and a ms13 b PageV3P4 end']);

    expect($parsed->hadiths[0]->textAr)->toBe('FIXTURE word: and a b end');
});

it('drops the space after a token at the start of a paragraph', function (): void {
    $parsed = openitiParse(['### | FIXTURE book 1', '# 1 - FIXTURE one', '# ms7 FIXTURE two']);

    expect($parsed->hadiths[0]->textAr)->toBe("FIXTURE one\nFIXTURE two");
});

it('drops an excluded block up to the next heading and ends the hadith before it', function (): void {
    $config = openitiAhmadConfig();
    $config['excluded'] = '/^### \$ FIXTURE editor comment$/u';
    $parsed = openitiParse([
        '### | FIXTURE book 1',
        '# 1 - FIXTURE text 1',
        '### $ FIXTURE editor comment',
        '# FIXTURE comment line one',
        '# FIXTURE comment line two',
        '### | FIXTURE book 2',
        '# 2 - FIXTURE text 2',
    ], $config);

    expect($parsed->excludedBlocks)->toBe(1)
        ->and($parsed->hadiths[0]->textAr)->toBe('FIXTURE text 1')
        ->and($parsed->hadiths[1]->textAr)->toBe('FIXTURE text 2')
        ->and($parsed->hadiths)->toHaveCount(2);
});

it('ends the hadith at an unknown ### heading and counts the line', function (): void {
    $parsed = openitiParse(['### | FIXTURE book 1', '# 1 - FIXTURE one', '### $ FIXTURE other heading', '# FIXTURE orphan line']);

    expect($parsed->otherHeadingLines)->toBe([3])
        ->and($parsed->hadiths[0]->textAr)->toBe('FIXTURE one')
        ->and($parsed->trailingLines)->toBe(1)
        ->and($parsed->leadInLines)->toBe(0);
});

it('creates the implicit book when a hadith comes before any book heading', function (): void {
    $parsed = openitiParse(['# 1 - FIXTURE one']);

    expect($parsed->implicitBook)->toBeTrue()
        ->and($parsed->books)->toHaveCount(1)
        ->and($parsed->books[0]->key)->toBe(0)
        ->and($parsed->books[0]->position)->toBe(0)
        ->and($parsed->books[0]->titleAr)->toBe('FIXTURE title — not a book')
        ->and($parsed->hadiths[0]->bookKey)->toBe(0);
});

it('counts the preface lines before the first unit, book or chapter and drops them', function (): void {
    $parsed = openitiParse(['FIXTURE preface line one', 'FIXTURE preface line two', '### | FIXTURE book 1', '# 1 - FIXTURE one']);

    expect($parsed->prefaceLines)->toBe(2)
        ->and($parsed->hadiths)->toHaveCount(1)
        ->and($parsed->implicitBook)->toBeFalse();
});

it('keeps a hadith whose final text is empty and counts it', function (): void {
    $parsed = openitiParse(['### | FIXTURE book 1', '# 1 -', '# 2 - FIXTURE two']);

    expect($parsed->hadiths)->toHaveCount(2)
        ->and($parsed->hadiths[0]->textAr)->toBe('')
        ->and($parsed->emptyText)->toBe(1);
});

it('counts a line that has no prefix and drops it', function (): void {
    $parsed = openitiParse(['### | FIXTURE book 1', '# 1 - FIXTURE one', 'FIXTURE bare line']);

    expect($parsed->unprefixedLines)->toBe(1)
        ->and($parsed->hadiths[0]->textAr)->toBe('FIXTURE one');
});

/*
| Footnote markers (plan §2 step 4): removed with the space before them; kept when glued, too large or not a number.
*/

it('removes footnote markers and keeps the look-alikes', function (): void {
    $parsed = openitiParse([
        '### | FIXTURE book 1',
        '# 1 - FIXTURE text one (1) and more (11) and (*) and [1] and x(1) and end (2)',
    ]);
    $hadith = $parsed->hadiths[0];

    expect($hadith->textAr)->toBe('FIXTURE text one and more (11) and (*) and [1] and x(1) and end')
        ->and(array_map(static fn ($marker): array => [$marker->number, $marker->offset], $hadith->footnotes))
        ->toBe([[1, mb_strlen('FIXTURE text one')], [2, mb_strlen('FIXTURE text one and more (11) and (*) and [1] and x(1) and end')]])
        ->and($parsed->footnotesRemoved)->toBe([1 => 1, 2 => 1]);
});

it('removes a footnote marker followed by a space and punctuation', function (): void {
    $parsed = openitiParse(['### | FIXTURE book 1', '# 1 - FIXTURE word (1) ، FIXTURE next']);

    expect($parsed->hadiths[0]->textAr)->toBe('FIXTURE word ، FIXTURE next');
});

it('reports a footnote sequence that breaks, and allows a restart at 1', function (): void {
    $parsed = openitiParse([
        '### | FIXTURE book 1',
        '# 1 - FIXTURE one (1) and (2) and (4)',
        '# 2 - FIXTURE two (1) and (2)',
    ]);

    expect($parsed->footnoteSequenceBreaks)->toBe([1]);
});

it('counts the space collapses that removals leave behind', function (): void {
    $parsed = openitiParse(['### | FIXTURE book 1', '# 1 - FIXTURE one  (1) two']);

    expect($parsed->hadiths[0]->textAr)->toBe('FIXTURE one two')
        ->and($parsed->spaceCollapses)->toBe(1);
});

/*
| Completeness (plan §3).
*/

it('reports missing and duplicated main numbers, joint covers, and order breaks', function (): void {
    $parsed = openitiParse([
        '### | FIXTURE book 1',
        '# 1 - FIXTURE',
        '# 2 - FIXTURE',
        '# 4 - FIXTURE',
        '# 4 - FIXTURE',
        '# 5، 7 - FIXTURE joint',
        '# 3 - FIXTURE',
        '# 9 - FIXTURE',
    ]);

    expect($parsed->missing)->toBe([8])
        ->and($parsed->duplicates)->toBe([4 => 2])
        ->and($parsed->orderBreaks)->toBe(1);
});

it('does not count sub or dotted heads as main numbers', function (): void {
    $parsed = openitiParse(['### | FIXTURE book 1', '# 1 - FIXTURE', '# 1 /2 - FIXTURE', '# . . / 1 - FIXTURE', '# 2 - FIXTURE']);

    expect($parsed->missing)->toBe([])
        ->and($parsed->duplicates)->toBe([])
        ->and($parsed->orderBreaks)->toBe(0);
});

it('skips a folded heading without counting it as another heading', function (): void {
    $parsed = openitiParse(['### | FIXTURE book 1', '# 1 - FIXTURE', '### ||| FIXTURE folded']);

    expect($parsed->chapters)->toBe([])
        ->and($parsed->hadiths)->toHaveCount(1)
        ->and($parsed->otherHeadingLines)->toBe([]);
});

it('gives lead-in lines to the next hadith, joined with one space unless the lead ends a sentence', function (): void {
    $parsed = openitiParse(['### | FIXTURE book 1', '# FIXTURE lead one', '~~FIXTURE lead two', '# 1 - FIXTURE body']);

    expect($parsed->hadiths[0]->textAr)->toBe('FIXTURE lead one FIXTURE lead two FIXTURE body')
        ->and($parsed->leadInLines)->toBe(2)
        ->and($parsed->leadInHadiths)->toBe(1)
        ->and($parsed->trailingLines)->toBe(0);
});

it('joins a lead that ends with sentence punctuation to the head with a newline', function (string $ending): void {
    $parsed = openitiParse(['### | FIXTURE book 1', "# FIXTURE lead {$ending}", '# 1 - FIXTURE body']);

    expect($parsed->hadiths[0]->textAr)->toBe("FIXTURE lead {$ending}\nFIXTURE body");
})->with([
    'period' => ['.'],
    'colon' => [':'],
    'exclamation' => ['!'],
    'quote' => ['"'],
    'guillemet' => ["\u{00BB}"],
    'question mark' => ["\u{061F}"],
]);

it('carries lead-in lines over a chapter heading and counts the lines left at the end of the file', function (): void {
    $parsed = openitiParse([
        '### | FIXTURE book 1',
        '# FIXTURE lead one',
        '### || FIXTURE chapter 1',
        '# 1 - FIXTURE body',
        '### | FIXTURE book 2',
        '# FIXTURE trailing one',
        '# FIXTURE trailing two',
    ]);

    expect($parsed->hadiths)->toHaveCount(1)
        ->and($parsed->hadiths[0]->textAr)->toBe('FIXTURE lead one FIXTURE body')
        ->and($parsed->leadInLines)->toBe(1)
        ->and($parsed->trailingLines)->toBe(2);
});

it('drops excluded block lines without counting them as lead-in lines', function (): void {
    $config = openitiAhmadConfig();
    $config['excluded'] = '/^### \$ FIXTURE editor comment$/u';
    $parsed = openitiParse([
        '### | FIXTURE book 1',
        '### $ FIXTURE editor comment',
        '# FIXTURE comment line',
        '### | FIXTURE book 2',
        '# 1 - FIXTURE body',
    ], $config);

    expect($parsed->leadInLines)->toBe(0)
        ->and($parsed->trailingLines)->toBe(0)
        ->and($parsed->hadiths[0]->textAr)->toBe('FIXTURE body');
});

it('appends a line that closes a span to the book title as its continuation', function (): void {
    $parsed = openitiParse(['### | FIXTURE book 1', '# FIXTURE title rest</span>', '# 1 - FIXTURE body']);

    expect($parsed->books[0]->titleAr)->toBe('FIXTURE book 1 FIXTURE title rest')
        ->and($parsed->titleContinuations)->toBe(1)
        ->and($parsed->leadInLines)->toBe(0)
        ->and($parsed->hadiths[0]->textAr)->toBe('FIXTURE body');
});

it('appends a closing-span continuation to a chapter title', function (): void {
    $parsed = openitiParse(['### || FIXTURE chapter 1', '# FIXTURE more</span>', '# 1 - FIXTURE body']);

    expect($parsed->chapters[0]->titleAr)->toBe('FIXTURE chapter 1 FIXTURE more')
        ->and($parsed->titleContinuations)->toBe(1);
});

it('takes a body line as lead-in when it follows a heading and does not close a span', function (): void {
    $parsed = openitiParse(['### | FIXTURE book 1', '# FIXTURE lead text', '# 1 - FIXTURE body']);

    expect($parsed->books[0]->titleAr)->toBe('FIXTURE book 1')
        ->and($parsed->titleContinuations)->toBe(0)
        ->and($parsed->leadInLines)->toBe(1);
});

it('removes div and span tags with the space before them and counts them', function (): void {
    $parsed = openitiParse([
        '### | FIXTURE book 1',
        '# 1 - FIXTURE alpha</span> beta',
        '# <div>',
        '# FIXTURE gamma<span class="x"></span>',
    ]);

    expect($parsed->hadiths[0]->textAr)->toBe("FIXTURE alpha beta\nFIXTURE gamma")
        ->and($parsed->htmlTagsRemoved)->toBe(4);
});

it('starts a chapter and a hadith on a unit_chapter line', function (): void {
    $config = openitiAhmadConfig();
    $config['unit_chapter'] = '/^### \|\| (?<n>[0-9]+) - (?<t>.+)$/u';
    $parsed = openitiParse(['### | FIXTURE book 1', '### || 5 - FIXTURE chapter five', '# FIXTURE body five'], $config);

    expect($parsed->chapters)->toHaveCount(1)
        ->and($parsed->chapters[0]->titleAr)->toBe('FIXTURE chapter five')
        ->and($parsed->hadiths)->toHaveCount(1)
        ->and($parsed->hadiths[0]->hadithNumber)->toBe('5')
        ->and($parsed->hadiths[0]->chapterKey)->toBe(0)
        ->and($parsed->hadiths[0]->textAr)->toBe('FIXTURE body five')
        ->and($parsed->otherHeadingLines)->toBe([]);
});

it('turns a one-line unit that matches chapter_body into a chapter, and its number is not a hadith', function (): void {
    $config = openitiAhmadConfig();
    $config['chapter_body'] = '/^باب /u';
    $parsed = openitiParse(['### | FIXTURE book 1', '# 1 - باب FIXTURE title', '# 2 - FIXTURE text 2'], $config);

    expect($parsed->chapters)->toHaveCount(1)
        ->and($parsed->chapters[0]->titleAr)->toBe('باب FIXTURE title')
        ->and($parsed->chapters[0]->bookKey)->toBe(0)
        ->and($parsed->numberedChapterTitles)->toBe(1)
        ->and($parsed->numberedChapterNumbers)->toBe(['1'])
        ->and($parsed->hadiths)->toHaveCount(1)
        ->and($parsed->hadiths[0]->hadithNumber)->toBe('2')
        ->and($parsed->hadiths[0]->chapterKey)->toBe(0)
        ->and($parsed->missing)->toBe([1]);
});

it('keeps a unit as a hadith when its text runs over one line', function (): void {
    $config = openitiAhmadConfig();
    $config['chapter_body'] = '/^باب /u';
    $parsed = openitiParse(['### | FIXTURE book 1', '# 1 - باب FIXTURE title', '# FIXTURE more'], $config);

    expect($parsed->numberedChapterTitles)->toBe(0)
        ->and($parsed->chapters)->toBe([])
        ->and($parsed->hadiths)->toHaveCount(1);
});

it('gives the lead-in of a numbered chapter back to the next hadith', function (): void {
    $config = openitiAhmadConfig();
    $config['chapter_body'] = '/^باب /u';
    $parsed = openitiParse(['### | FIXTURE book 1', '# FIXTURE lead one.', '# 1 - باب FIXTURE title', '# 2 - FIXTURE text 2'], $config);

    expect($parsed->hadiths)->toHaveCount(1)
        ->and($parsed->hadiths[0]->textAr)->toBe("FIXTURE lead one.\nFIXTURE text 2")
        ->and($parsed->leadInLines)->toBe(1)
        ->and($parsed->leadInHadiths)->toBe(1)
        ->and($parsed->numberedChapterTitles)->toBe(1)
        ->and($parsed->trailingLines)->toBe(0);
});

it('refuses bytes that are not UTF-8', function (): void {
    expect(fn () => openitiParse(["\xC3\x28"]))->toThrow(HadithSourceFormatException::class, 'openiti_encoding');
});

it('refuses a config without a unit pattern', function (): void {
    expect(fn () => (new OpenItiCollectionParser)->parse('', ['book' => null]))
        ->toThrow(HadithSourceFormatException::class, 'openiti_unit_missing');
});

/*
| Round trip (plan §5): the source is unaltered except for the closed list. An independent second implementation builds the
| text; the footnote markers the parser removed are put back at their recorded offsets; both must be equal.
*/

it('round-trips every fixture to the independently built text', function (array $lines): void {
    $config = openitiAhmadConfig();
    $bytes = openitiBytes($lines);
    $parsed = (new OpenItiCollectionParser)->parse($bytes, $config);
    $reference = openitiReferenceTexts($bytes, $config);

    expect($parsed->hadiths)->toHaveCount(count($reference));

    foreach ($parsed->hadiths as $index => $hadith) {
        $restored = openitiReinsert($hadith->textAr, $hadith->footnotes);

        expect(trim($restored, " \t\n\r\x0B\f"))->toBe(trim($reference[$index], " \t\n\r\x0B\f"));
    }
})->with([
    'heads and markers' => [[
        '### | FIXTURE book 1',
        '# 1 - FIXTURE text 1 (1) — not a hadith (11) [1]',
        '# * 2 - FIXTURE text 2 x(1) — not a hadith',
        '# (•) 3 - FIXTURE text 3 — (2) not a hadith',
        '# ° • 4 - FIXTURE text 4 — not a hadith (1)',
        '# *5 - FIXTURE text 5 ms9 — not a hadith',
        '# 6 ms12 - FIXTURE text 6 — not a hadith',
    ]],
    'page headings and continuations' => [[
        '### | FIXTURE book 1',
        '# 1 - FIXTURE first part (1)',
        '# PageV12P3',
        '# FIXTURE second part ms7: and tail (2) end',
        '~~FIXTURE continued (3)',
        '# PageV12P4',
        '# FIXTURE last paragraph',
    ]],
    'sub, dotted and joint heads' => [[
        '### | FIXTURE book 1',
        '# 7 - FIXTURE text 7 (1)',
        '# . . / 1 - FIXTURE text 7.1',
        '# 8 /2 - FIXTURE text 8.2 (1) (2)',
        '# 9، 10 - FIXTURE text 9 and 10',
    ]],
    'lead-in lines and trailing lines' => [[
        '### | FIXTURE book 1',
        '# FIXTURE lead one.',
        '~~FIXTURE lead two (1)',
        '# 1 - FIXTURE body (2) end',
        '# FIXTURE lead after the head',
        '### || FIXTURE chapter 1',
        '# FIXTURE trailing (3)',
    ]],
    'html tags' => [[
        '### | FIXTURE book 1',
        '# 1 - FIXTURE alpha</span> beta',
        '# <div>',
        '# FIXTURE gamma<span class="x"></span> (1)',
    ]],
    'chapters, books and an implicit book' => [[
        '# 1 - FIXTURE text 1',
        '### | FIXTURE book 2',
        '### || FIXTURE chapter 1',
        '# 2 - FIXTURE text 2 (1)',
    ]],
]);

it('moves the opening phrase that the source puts before the next head to that hadith and counts it', function (): void {
    $lines = ['### | FIXTURE book 1'];

    for ($number = 1; $number <= 9; $number++) {
        $lines[] = '# '.$number.' - نص. كلمة،';
    }

    $lines[] = '# 10 - نص';
    $parsed = openitiParse($lines);

    expect($parsed->hadiths)->toHaveCount(10)
        ->and($parsed->hadiths[0]->textAr)->toBe('نص.')
        ->and($parsed->hadiths[1]->textAr)->toBe('كلمة، نص.')
        ->and($parsed->hadiths[9]->textAr)->toBe('كلمة، نص')
        ->and($parsed->hadiths[9]->hadithNumber)->toBe('10')
        ->and($parsed->displacedOpeningsMoved)->toBe(9)
        ->and($parsed->displacedOpeningsEmptied)->toBe(0)
        ->and($parsed->emptyText)->toBe(0);
});
