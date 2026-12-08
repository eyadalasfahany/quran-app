<?php

declare(strict_types=1);

namespace App\Domains\Hadith\Services;

use App\Domains\Hadith\Exceptions\HadithSourceFormatException;
use App\Domains\Hadith\Import\Records\OpenItiFootnoteMarker;
use App\Domains\Hadith\Import\Records\OpenItiParsedBook;
use App\Domains\Hadith\Import\Records\OpenItiParsedChapter;
use App\Domains\Hadith\Import\Records\OpenItiParsedCollection;
use App\Domains\Hadith\Import\Records\OpenItiParsedHadith;

/**
 * Parses one pinned OpenITI collection file into hadiths, books and chapters (plan hadith-musnad-ahmad §3, ADR 0112).
 *
 * The only changes to the source text are the closed markup list in this class: the line prefixes, the page and milestone
 * tokens, the joins of continuation lines, the footnote markers and the trimming. Everything else stays byte for byte.
 * Offsets are character offsets (mb_), so they match the stored text.
 */
final class OpenItiCollectionParser
{
    /** ASCII whitespace that trimming removes at both ends of a text. */
    private const string TRIM_CHARACTERS = " \t\n\r\x0B\f";

    /** Page and milestone tokens, and the div and span tags (removed with the space before them). */
    private const string TOKEN_PATTERN = '/PageV[0-9]+P[0-9]+|ms[0-9]+|<\/?(?:div|span)(?:\s[^>]*)?>/u';

    private const string HTML_PATTERN = '/<\/?(?:div|span)(?:\s[^>]*)?>/u';

    /** Punctuation after which a lead-in and its hadith head are joined with a newline (plan: lead-in lines). */
    private const array LEAD_END_PUNCTUATION = ['.', "\u{061F}", '!', ':', "\u{00BB}", '"'];

    private const string FOOTNOTE_PATTERN = '/\((?<n>[1-9][0-9]*)\)/u';

    private const int DEFAULT_FOOTNOTE_MAX = 10;

    public function __construct(
        private DisplacedOpeningMover $displacedOpenings = new DisplacedOpeningMover,
    ) {}

    /**
     * @param  array<string, mixed>  $config  one entry of config hadith.openiti_collections (see the ADR for the keys)
     *
     * @throws HadithSourceFormatException when the bytes are not UTF-8 or the config has no unit pattern
     */
    public function parse(string $bytes, array $config): OpenItiParsedCollection
    {
        if (! mb_check_encoding($bytes, 'UTF-8')) {
            throw new HadithSourceFormatException('The OpenITI source is not valid UTF-8 (openiti_encoding).');
        }

        $unit = $this->pattern($config, 'unit');

        if ($unit === null) {
            throw new HadithSourceFormatException('The OpenITI config has no unit pattern (openiti_unit_missing).');
        }

        $unitChapter = $this->pattern($config, 'unit_chapter');
        $chapterBody = $this->pattern($config, 'chapter_body');
        $book = $this->pattern($config, 'book');
        $chapter = $this->pattern($config, 'chapter');
        $chapterFold = $this->pattern($config, 'chapter_fold');
        $transparent = $this->pattern($config, 'transparent');
        $excluded = $this->pattern($config, 'excluded');
        $footnoteMax = is_int($config['footnote_max'] ?? null) ? $config['footnote_max'] : self::DEFAULT_FOOTNOTE_MAX;
        $implicitTitle = is_string($config['title_ar'] ?? null) ? $config['title_ar'] : '';

        $lines = explode("\n", $bytes);

        if (end($lines) === '') {
            array_pop($lines);
        }

        /** @var list<OpenItiParsedBook> $books */
        $books = [];
        /** @var list<OpenItiParsedChapter> $chapters */
        $chapters = [];
        $raw = [];
        $pieces = [];
        /** @var list<array{text: string, separator: ?string}> $leadPieces body lines waiting for the next hadith head */
        $leadPieces = [];
        $footnotesRemoved = [];
        $spaceCollapses = 0;
        $htmlRemoved = 0;
        $started = false;
        $implicitBook = false;
        $currentBook = null;
        $currentChapter = null;
        $current = null;
        $excludedMode = false;
        $pageBreakPending = false;
        $lastMainNumber = null;
        /** @var array{kind: string, index: int}|null $titleTarget the heading whose title the next body line may continue */
        $titleTarget = null;
        $prefaceLines = 0;
        $excludedBlocks = 0;
        $otherHeadingLines = [];
        $unprefixedLines = 0;
        $leadInLines = 0;
        $leadInHadiths = 0;
        $titleContinuations = 0;
        /** @var array<int, true> $skipped raw indexes of units that became numbered chapter titles */
        $skipped = [];
        /** @var array<int, int> $leadCounts lead-in pieces attached to each raw unit */
        $leadCounts = [];
        /** @var list<string> $numberedChapterNumbers */
        $numberedChapterNumbers = [];
        $position = 0;

        foreach ($lines as $index => $rawLine) {
            $lineNumber = $index + 1;
            $line = rtrim($rawLine, "\r");
            $isHeading = str_starts_with($line, '###');
            $unitMatch = [];
            $isUnit = preg_match($unit, $line, $unitMatch) === 1;
            $unitChapterMatch = [];
            $isUnitChapter = $unitChapter !== null && preg_match($unitChapter, $line, $unitChapterMatch) === 1;
            $isNewHadith = $isUnit || $isUnitChapter;

            if ($excludedMode && ! $isHeading && ! $isNewHadith) {
                continue;
            }

            $excludedMode = false;
            $bookMatch = [];
            $chapterMatch = [];
            $isBook = $book !== null && preg_match($book, $line, $bookMatch) === 1;
            $isChapter = $chapter !== null && preg_match($chapter, $line, $chapterMatch) === 1;

            if (! $started && ! $isNewHadith && ! $isBook && ! $isChapter) {
                $prefaceLines++;

                continue;
            }

            if ($transparent !== null && preg_match($transparent, $line) === 1) {
                $pageBreakPending = $current !== null || $leadPieces !== [];

                continue;
            }

            if (($isNewHadith || $isBook || $isChapter || $isHeading) && is_int($current)) {
                if ($chapterBody !== null) {
                    $leadCount = $leadCounts[$current] ?? 0;
                    $title = $this->chapterUnitTitle($pieces[$current], $leadCount, $chapterBody, $footnoteMax);

                    if ($title !== null) {
                        $skipped[$current] = true;
                        $chapters[] = new OpenItiParsedChapter(count($chapters), $raw[$current]['bookKey'], $title['text'], count($chapters));
                        $currentChapter = count($chapters) - 1;
                        $footnotesRemoved = $this->countFootnotes($footnotesRemoved, $title['footnotes']);
                        $spaceCollapses += $title['collapses'];
                        $htmlRemoved += $title['html'];
                        $numberedChapterNumbers[] = $raw[$current]['hadithNumber'];

                        if ($leadCount > 0) {
                            $leadInLines -= $leadCount;
                            $leadInHadiths--;
                        }

                        $leadPieces = $title['lead'];
                    }
                }
            }

            $titleCandidate = $titleTarget;
            $titleTarget = null;

            if ($isNewHadith) {
                $started = true;
                $currentBook ??= $this->implicitBook($books, $implicitTitle, $implicitBook);

                if ($isUnitChapter) {
                    $title = $this->assemble([['text' => (string) ($unitChapterMatch['t'] ?? ''), 'separator' => null]], $footnoteMax);
                    $footnotesRemoved = $this->countFootnotes($footnotesRemoved, $title['footnotes']);
                    $spaceCollapses += $title['collapses'];
                    $htmlRemoved += $title['html'];
                    $chapters[] = new OpenItiParsedChapter(count($chapters), $currentBook, $title['text'], count($chapters));
                    $currentChapter = count($chapters) - 1;
                }

                $number = $this->headNumber($isUnit ? $unitMatch : $unitChapterMatch, $lastMainNumber);
                $raw[] = [
                    'hadithNumber' => $number['hadithNumber'],
                    'mainNumber' => $number['mainNumber'],
                    'numberFirst' => $number['numberFirst'],
                    'numberLast' => $number['numberLast'],
                    'mark' => $number['mark'],
                    'bookKey' => $currentBook,
                    'chapterKey' => $currentChapter,
                    'sourceLine' => $lineNumber,
                ];
                $head = ['text' => $isUnit ? substr($line, strlen($unitMatch[0])) : '', 'separator' => null];

                if ($leadPieces === []) {
                    $pieces[] = [$head];
                } else {
                    $head['separator'] = $this->junction($this->assemble($leadPieces, $footnoteMax)['text']);
                    $head['text'] = ltrim($head['text'], self::TRIM_CHARACTERS);
                    $leadCounts[count($raw) - 1] = count($leadPieces);
                    $pieces[] = [...$leadPieces, $head];
                    $leadInLines += count($leadPieces);
                    $leadInHadiths++;
                    $leadPieces = [];
                }

                $current = count($raw) - 1;
                $pageBreakPending = false;
                $lastMainNumber = $number['mainNumber'] !== null ? (string) $number['mainNumber'] : $lastMainNumber;

                continue;
            }

            if ($isBook) {
                $started = true;
                $current = null;
                $title = $this->assemble([['text' => (string) ($bookMatch['t'] ?? ''), 'separator' => null]], $footnoteMax);
                $footnotesRemoved = $this->countFootnotes($footnotesRemoved, $title['footnotes']);
                $spaceCollapses += $title['collapses'];
                $htmlRemoved += $title['html'];
                $books[] = new OpenItiParsedBook(count($books), $title['text'], count($books));
                $currentBook = count($books) - 1;
                $currentChapter = null;
                $pageBreakPending = false;
                $titleTarget = ['kind' => 'book', 'index' => $currentBook];

                continue;
            }

            if ($isChapter) {
                $started = true;
                $current = null;
                $currentBook ??= $this->implicitBook($books, $implicitTitle, $implicitBook);
                $title = $this->assemble([['text' => (string) ($chapterMatch['t'] ?? ''), 'separator' => null]], $footnoteMax);
                $footnotesRemoved = $this->countFootnotes($footnotesRemoved, $title['footnotes']);
                $spaceCollapses += $title['collapses'];
                $htmlRemoved += $title['html'];
                $chapters[] = new OpenItiParsedChapter(count($chapters), $currentBook, $title['text'], count($chapters));
                $currentChapter = count($chapters) - 1;
                $pageBreakPending = false;
                $titleTarget = ['kind' => 'chapter', 'index' => $currentChapter];

                continue;
            }

            if ($isHeading) {
                $current = null;
                $pageBreakPending = false;

                if ($chapterFold !== null && preg_match($chapterFold, $line) === 1) {
                    continue;
                }

                if ($excluded !== null && preg_match($excluded, $line) === 1) {
                    $excludedBlocks++;
                    $excludedMode = true;

                    continue;
                }

                $otherHeadingLines[] = $lineNumber;

                continue;
            }

            if (! str_starts_with($line, '# ') && ! str_starts_with($line, '~~')) {
                $unprefixedLines++;

                continue;
            }

            $content = substr($line, 2);

            if ($titleCandidate !== null && str_ends_with(trim($line, self::TRIM_CHARACTERS), '</span>')) {
                $continuation = $this->assemble([['text' => $content, 'separator' => null]], $footnoteMax);
                $footnotesRemoved = $this->countFootnotes($footnotesRemoved, $continuation['footnotes']);
                $spaceCollapses += $continuation['collapses'];
                $htmlRemoved += $continuation['html'];
                $titleContinuations++;

                if ($titleCandidate['kind'] === 'book') {
                    $old = $books[$titleCandidate['index']];
                    $books[$titleCandidate['index']] = new OpenItiParsedBook($old->key, $this->joinTitle($old->titleAr, $continuation['text']), $old->position);
                    $books = array_values($books);
                } else {
                    $old = $chapters[$titleCandidate['index']];
                    $chapters[$titleCandidate['index']] = new OpenItiParsedChapter($old->key, $old->bookKey, $this->joinTitle($old->titleAr, $continuation['text']), $old->position);
                    $chapters = array_values($chapters);
                }

                continue;
            }

            $visible = trim((string) preg_replace(self::HTML_PATTERN, '', $content), self::TRIM_CHARACTERS);

            if ($content !== '' && $visible === '') {
                $htmlRemoved += (int) preg_match_all(self::HTML_PATTERN, $content);

                continue;
            }

            $separator = str_starts_with($line, '~~') || $pageBreakPending ? ' ' : "\n";
            $pageBreakPending = false;

            if ($current === null) {
                $leadPieces[] = ['text' => $content, 'separator' => $leadPieces === [] ? null : $separator];
            } else {
                $pieces[$current][] = ['text' => $content, 'separator' => $separator];
            }
        }

        if ($current !== null) {
            if ($chapterBody !== null) {
                $leadCount = $leadCounts[$current] ?? 0;
                $title = $this->chapterUnitTitle($pieces[$current], $leadCount, $chapterBody, $footnoteMax);

                if ($title !== null) {
                    $skipped[$current] = true;
                    $chapters[] = new OpenItiParsedChapter(count($chapters), $raw[$current]['bookKey'], $title['text'], count($chapters));
                    $currentChapter = count($chapters) - 1;
                    $footnotesRemoved = $this->countFootnotes($footnotesRemoved, $title['footnotes']);
                    $spaceCollapses += $title['collapses'];
                    $htmlRemoved += $title['html'];
                    $numberedChapterNumbers[] = $raw[$current]['hadithNumber'];

                    if ($leadCount > 0) {
                        $leadInLines -= $leadCount;
                        $leadInHadiths--;
                    }

                    $leadPieces = $title['lead'];
                }
            }
        }

        $hadiths = [];
        $occurrences = [];
        $footnoteSequenceBreaks = [];

        foreach ($raw as $index => $record) {
            if (isset($skipped[$index])) {
                continue;
            }

            $position++;
            $assembled = $this->assemble($pieces[$index], $footnoteMax);
            $footnotesRemoved = $this->countFootnotes($footnotesRemoved, $assembled['footnotes']);
            $spaceCollapses += $assembled['collapses'];
            $htmlRemoved += $assembled['html'];
            $occurrences[$record['hadithNumber']] = ($occurrences[$record['hadithNumber']] ?? 0) + 1;

            if ($this->breaksFootnoteSequence($assembled['footnotes'])) {
                $footnoteSequenceBreaks[] = $position;
            }

            $hadiths[] = new OpenItiParsedHadith(
                hadithNumber: $record['hadithNumber'],
                occurrence: $occurrences[$record['hadithNumber']],
                numberFirst: $record['numberFirst'],
                numberLast: $record['numberLast'],
                mark: $record['mark'],
                bookKey: $record['bookKey'],
                chapterKey: $record['chapterKey'],
                position: $position,
                sourceLine: $record['sourceLine'],
                textAr: $assembled['text'],
                footnotes: array_map(
                    static fn (array $marker): OpenItiFootnoteMarker => new OpenItiFootnoteMarker($marker[0], $marker[1]),
                    $assembled['footnotes'],
                ),
            );
        }

        $displaced = $this->displacedOpenings->move($hadiths);
        $hadiths = $displaced->hadiths;
        $emptyText = count(array_filter($hadiths, static fn (OpenItiParsedHadith $hadith): bool => $hadith->textAr === ''));

        [$missing, $duplicates, $orderBreaks] = $this->completeness(array_values(array_diff_key($raw, $skipped)));

        return new OpenItiParsedCollection(
            books: $books,
            chapters: $chapters,
            hadiths: $hadiths,
            implicitBook: $implicitBook,
            prefaceLines: $prefaceLines,
            excludedBlocks: $excludedBlocks,
            spaceCollapses: $spaceCollapses,
            otherHeadingLines: $otherHeadingLines,
            leadInLines: $leadInLines,
            leadInHadiths: $leadInHadiths,
            trailingLines: count($leadPieces),
            numberedChapterTitles: count($numberedChapterNumbers),
            numberedChapterNumbers: $numberedChapterNumbers,
            titleContinuations: $titleContinuations,
            htmlTagsRemoved: $htmlRemoved,
            unprefixedLines: $unprefixedLines,
            missing: $missing,
            duplicates: $duplicates,
            orderBreaks: $orderBreaks,
            footnoteSequenceBreaks: $footnoteSequenceBreaks,
            footnotesRemoved: $footnotesRemoved,
            emptyText: $emptyText,
            displacedOpeningsMoved: $displaced->moved,
            displacedOpeningsEmptied: $displaced->emptied,
        );
    }

    /**
     * @param  array<string, mixed>  $config
     */
    private function pattern(array $config, string $key): ?string
    {
        $value = $config[$key] ?? null;

        return is_string($value) && $value !== '' ? $value : null;
    }

    /**
     * Creates the implicit book (key 0) the first time a hadith or chapter comes before any book heading.
     *
     * @param  list<OpenItiParsedBook>  $books
     */
    private function implicitBook(array &$books, string $title, bool &$implicitBook): int
    {
        $implicitBook = true;
        $books[] = new OpenItiParsedBook(0, $title, 0);

        return 0;
    }

    /**
     * The number fields of a hadith head. A dotted head continues the last main number; a sub head is «n/sub»; a joint
     * head («N، M») keeps N as the number and records M as its last number.
     *
     * @param  array<int|string, string>  $match
     * @return array{hadithNumber: string, mainNumber: ?int, numberFirst: ?int, numberLast: ?int, mark: ?string}
     */
    private function headNumber(array $match, ?string $lastMainNumber): array
    {
        $number = (string) (int) ($match['n'] ?? '0');
        $dots = ($match['dots'] ?? '') !== '';
        $sub = ($match['sub'] ?? '') !== '' ? (string) (int) $match['sub'] : null;
        $joint = ($match['n2'] ?? '') !== '' ? (int) $match['n2'] : null;
        $mark = trim((string) preg_replace('/ +/u', ' ', $match['mark'] ?? ''));

        $hadithNumber = match (true) {
            $dots => ($lastMainNumber ?? '0').'/'.$number,
            $sub !== null => $number.'/'.$sub,
            default => $number,
        };
        $isMain = ! $dots && $sub === null;

        return [
            'hadithNumber' => $hadithNumber,
            'mainNumber' => $isMain ? (int) $number : null,
            'numberFirst' => $joint !== null ? (int) $number : null,
            'numberLast' => $joint,
            'mark' => $mark === '' ? null : $mark,
        ];
    }

    /**
     * Joins the pieces of a text (separator before each piece after the first), then trims it.
     *
     * @param  list<array{text: string, separator: ?string}>  $pieces
     * @return array{text: string, footnotes: list<array{0: int, 1: int}>, collapses: int, html: int}
     */
    private function assemble(array $pieces, int $footnoteMax): array
    {
        $buffer = '';
        $footnotes = [];
        $collapses = 0;
        $html = 0;

        foreach ($pieces as $piece) {
            if ($piece['separator'] !== null) {
                $buffer .= $piece['separator'];
            }

            $base = mb_strlen($buffer);
            $cleaned = $this->cleanPiece($piece['text'], $footnoteMax);
            $buffer .= $cleaned['text'];
            $collapses += $cleaned['collapses'];
            $html += $cleaned['html'];

            foreach ($cleaned['footnotes'] as [$number, $offset]) {
                $footnotes[] = [$number, $base + $offset];
            }
        }

        $leadingBytes = strlen($buffer) - strlen(ltrim($buffer, self::TRIM_CHARACTERS));
        $leadingChars = mb_strlen(substr($buffer, 0, $leadingBytes));

        return [
            'text' => trim($buffer, self::TRIM_CHARACTERS),
            'footnotes' => array_map(
                static fn (array $marker): array => [$marker[0], max(0, $marker[1] - $leadingChars)],
                $footnotes,
            ),
            'collapses' => $collapses,
            'html' => $html,
        ];
    }

    /**
     * The title of a unit whose own text (without its lead-in) is one line matching chapter_body; null when it is a hadith.
     *
     * @param  list<array{text: string, separator: ?string}>  $pieces
     * @return array{text: string, footnotes: list<array{0: int, 1: int}>, collapses: int, html: int, lead: list<array{text: string, separator: ?string}>}|null
     */
    private function chapterUnitTitle(array $pieces, int $leadCount, string $pattern, int $footnoteMax): ?array
    {
        $own = array_slice($pieces, $leadCount);

        if ($own !== []) {
            $own[0]['separator'] = null;
        }

        $assembled = $this->assemble($own, $footnoteMax);

        if (str_contains($assembled['text'], "\n") || preg_match($pattern, $assembled['text']) !== 1) {
            return null;
        }

        return [
            'text' => $assembled['text'],
            'footnotes' => $assembled['footnotes'],
            'collapses' => $assembled['collapses'],
            'html' => $assembled['html'],
            'lead' => array_slice($pieces, 0, $leadCount),
        ];
    }

    /**
     * The lead-in of a hadith is joined to its head with a newline after sentence-ending punctuation, else with one space.
     */
    private function junction(string $leadText): string
    {
        $last = mb_substr($leadText, -1);

        return in_array($last, self::LEAD_END_PUNCTUATION, true) ? "\n" : ' ';
    }

    /**
     * A heading title with the continuation line appended after one space.
     */
    private function joinTitle(string $title, string $continuation): string
    {
        return trim($title.' '.$continuation, self::TRIM_CHARACTERS);
    }

    /**
     * Removes the page and milestone tokens, the div and span tags and the footnote markers of one piece (steps 2, 4 and 5 of
     * plan §2).
     *
     * @return array{text: string, footnotes: list<array{0: int, 1: int}>, collapses: int, html: int}
     */
    private function cleanPiece(string $text, int $footnoteMax): array
    {
        $collapses = 0;
        $html = 0;
        $text = $this->removeTokens($text, $collapses, $html);
        $footnotes = [];
        $from = 0;

        while (preg_match(self::FOOTNOTE_PATTERN, $text, $match, PREG_OFFSET_CAPTURE, $from) === 1) {
            $start = $match[0][1];
            $length = strlen($match[0][0]);
            $number = (int) $match['n'][0];
            $from = $start + $length;
            $after = substr($text, $start + $length, 1);

            if ($number > $footnoteMax || ($after !== '' && $after !== ' ') || ($start > 0 && substr($text, $start - 1, 1) !== ' ')) {
                continue;
            }

            if ($start === 0) {
                $text = substr($text, $length + ($after === ' ' ? 1 : 0));
                $footnotes[] = [$number, 0];
                $from = 0;

                continue;
            }

            $prefix = substr($text, 0, $start - 1);
            $rest = substr($text, $start + $length);

            if ($prefix !== '' && str_ends_with($prefix, ' ') && str_starts_with($rest, ' ')) {
                $rest = substr($rest, 1);
                $collapses++;
            }

            $footnotes[] = [$number, mb_strlen($prefix)];
            $text = $prefix.$rest;
            $from = $start - 1;
        }

        return ['text' => $text, 'footnotes' => $footnotes, 'collapses' => $collapses, 'html' => $html];
    }

    /**
     * A page or milestone token, or a div or span tag, and the space directly before it go. At the start of a piece the space
     * after it goes too.
     */
    private function removeTokens(string $text, int &$collapses, int &$html): string
    {
        $from = 0;

        while (preg_match(self::TOKEN_PATTERN, $text, $match, PREG_OFFSET_CAPTURE, $from) === 1) {
            $start = $match[0][1];
            $length = strlen($match[0][0]);

            if (str_starts_with($match[0][0], '<')) {
                $html++;
            }

            if ($start === 0) {
                $text = substr($text, $length + (substr($text, $length, 1) === ' ' ? 1 : 0));
                $from = 0;

                continue;
            }

            if (substr($text, $start - 1, 1) === ' ') {
                $prefix = substr($text, 0, $start - 1);
                $rest = substr($text, $start + $length);

                if ($prefix !== '' && str_ends_with($prefix, ' ') && str_starts_with($rest, ' ')) {
                    $rest = substr($rest, 1);
                    $collapses++;
                }

                $text = $prefix.$rest;
                $from = $start - 1;

                continue;
            }

            $text = substr($text, 0, $start).substr($text, $start + $length);
            $from = $start;
        }

        return $text;
    }

    /**
     * @param  array<int, int>  $counts
     * @param  list<array{0: int, 1: int}>  $footnotes
     * @return array<int, int>
     */
    private function countFootnotes(array $counts, array $footnotes): array
    {
        foreach ($footnotes as [$number]) {
            $counts[$number] = ($counts[$number] ?? 0) + 1;
        }

        ksort($counts, SORT_NUMERIC);

        return $counts;
    }

    /**
     * Each footnote marker after the first is 1 or one more than the previous marker of the same hadith. The edition numbers
     * footnotes per printed page, so a hadith may start at any number and restarts at 1 on a new page.
     *
     * @param  list<array{0: int, 1: int}>  $footnotes
     */
    private function breaksFootnoteSequence(array $footnotes): bool
    {
        $previous = null;

        foreach ($footnotes as [$number]) {
            if ($previous !== null && $number !== 1 && $number !== $previous + 1) {
                return true;
            }

            $previous = $number;
        }

        return false;
    }

    /**
     * Missing and duplicated main numbers, and the count of main numbers smaller than the previous one. A joint head covers
     * its last number too.
     *
     * @param  list<array{hadithNumber: string, mainNumber: ?int, numberFirst: ?int, numberLast: ?int, mark: ?string, bookKey: int, chapterKey: ?int, sourceLine: int}>  $raw
     * @return array{0: list<int>, 1: array<int, int>, 2: int}
     */
    private function completeness(array $raw): array
    {
        $covered = [];
        $counts = [];
        $maxNumber = 0;
        $previous = null;
        $orderBreaks = 0;

        foreach ($raw as $record) {
            $number = $record['mainNumber'];

            if ($number === null) {
                continue;
            }

            $maxNumber = max($maxNumber, $number);
            $covered[$number] = true;
            $counts[$number] = ($counts[$number] ?? 0) + 1;

            if ($record['numberLast'] !== null) {
                for ($joined = $number; $joined <= $record['numberLast']; $joined++) {
                    $covered[$joined] = true;
                }
            }

            if ($previous !== null && $number < $previous) {
                $orderBreaks++;
            }

            $previous = $number;
        }

        $missing = [];

        for ($number = 1; $number <= $maxNumber; $number++) {
            if (! isset($covered[$number])) {
                $missing[] = $number;
            }
        }

        $duplicates = array_filter($counts, static fn (int $count): bool => $count > 1);
        ksort($duplicates, SORT_NUMERIC);

        return [$missing, $duplicates, $orderBreaks];
    }
}
