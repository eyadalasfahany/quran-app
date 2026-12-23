<?php

declare(strict_types=1);

namespace App\Domains\Hadith\Services;

use App\Domains\Hadith\Import\Records\DisplacedOpeningResult;
use App\Domains\Hadith\Import\Records\OpenItiFootnoteMarker;
use App\Domains\Hadith\Import\Records\OpenItiParsedHadith;

/**
 * Moves the opening words of a hadith back to the hadith they belong to. Some sources put the first words of each hadith
 * (a short phrase ending with a comma) on the line before the next number head, so a hadith ends with the next hadith's
 * opening phrase. The phrase is measured per collection: the longest comma-ending phrase that covers at least
 * MIN_SHARE_PERCENT of the hadiths is moved. Only whitespace is changed: the non-whitespace characters
 * stay in the same order.
 */
final readonly class DisplacedOpeningMover
{
    /** A candidate phrase must cover at least this share of the hadiths before anything moves. */
    private const int MIN_SHARE_PERCENT = 10;

    /** Longest phrase in words that is measured. */
    private const int MAX_WORDS = 4;

    /** Shortest phrase in characters that is measured. */
    private const int MIN_CHARACTERS = 2;

    /** ASCII whitespace that trimming removes at both ends of a text. */
    private const string TRIM_CHARACTERS = " \t\n\r\x0B\f";

    /** Characters that end a sentence; a candidate fragment starts after the last one. */
    private const array SENTENCE_END = ['.', "\u{061F}", '!', "\u{00BB}", '"'];

    /** Characters that may stand right before a moved phrase (or the start of the text, or whitespace). */
    private const array BEFORE_PHRASE = ['،', ',', '.', "\u{061F}", '!', "\u{00BB}", '"'];

    /** Characters a candidate may start with; they are trimmed from the candidate. */
    private const string LEADING_PATTERN = '/^[\x{060C},\x20]+/u';

    /**
     * The end of each hadith is read from its text before any move, so a phrase that has just been moved into a hadith is
     * never moved on again.
     *
     * @param  list<OpenItiParsedHadith>  $hadiths  the hadiths of one collection in source order
     */
    public function move(array $hadiths): DisplacedOpeningResult
    {
        $phrase = $this->dominantPhrase($hadiths);

        if ($phrase === null) {
            return new DisplacedOpeningResult($hadiths, 0, 0, false);
        }

        $working = $hadiths;
        $moved = 0;
        $emptied = 0;
        $last = count($working) - 1;

        for ($index = 0; $index < $last; $index++) {
            $current = $working[$index];
            $trimmed = rtrim($current->textAr, self::TRIM_CHARACTERS);
            $phraseLength = strlen($phrase);

            if (! str_ends_with(rtrim($hadiths[$index]->textAr, self::TRIM_CHARACTERS), $phrase) || ! str_ends_with($trimmed, $phrase)) {
                continue;
            }

            $before = substr($trimmed, 0, strlen($trimmed) - $phraseLength);

            if (! $this->isPhraseBoundary($before)) {
                continue;
            }

            $next = $working[$index + 1];

            if (str_starts_with($next->textAr, $phrase)) {
                continue;
            }

            $phraseStart = mb_strlen($before);

            foreach ($current->footnotes as $footnote) {
                if ($footnote->offset >= $phraseStart) {
                    continue 2;
                }
            }

            $newText = rtrim($before, self::TRIM_CHARACTERS);
            $phraseCharacters = mb_strlen($phrase);

            if ($next->textAr === '') {
                $nextText = $phrase;
                $nextFootnotes = $next->footnotes;
            } else {
                $nextText = $phrase.' '.$next->textAr;
                $shift = $phraseCharacters + 1;
                $nextFootnotes = array_map(
                    static fn (OpenItiFootnoteMarker $marker): OpenItiFootnoteMarker => new OpenItiFootnoteMarker($marker->number, $marker->offset + $shift),
                    $next->footnotes,
                );
            }

            $working[$index] = $this->withText($current, $newText, $current->footnotes);
            $working[$index + 1] = $this->withText($next, $nextText, $nextFootnotes);
            $moved++;

            if ($newText === '') {
                $emptied++;
            }
        }

        return new DisplacedOpeningResult(array_values($working), $moved, $emptied, true);
    }

    /**
     * The phrase to move. A shorter suffix is counted at least as often as any longer suffix that ends with it, so the count
     * alone would always pick the shortest one. Among the candidates whose count reaches the share (count × 100 at least
     * MIN_SHARE_PERCENT × hadiths), the phrase with the most words wins; then the higher count; then the longer string. Null
     * when no candidate reaches the share.
     *
     * @param  list<OpenItiParsedHadith>  $hadiths
     */
    private function dominantPhrase(array $hadiths): ?string
    {
        $counts = [];
        $last = count($hadiths) - 1;

        for ($index = 0; $index < $last; $index++) {
            foreach (array_unique($this->candidates($hadiths[$index]->textAr)) as $candidate) {
                $counts[$candidate] = ($counts[$candidate] ?? 0) + 1;
            }
        }

        $best = null;
        $bestWords = 0;
        $bestCount = 0;

        foreach ($counts as $candidate => $count) {
            $candidate = (string) $candidate;

            if ($count * 100 < self::MIN_SHARE_PERCENT * count($hadiths)) {
                continue;
            }

            $words = substr_count($candidate, ' ') + 1;

            if ($best === null
                || $words > $bestWords
                || ($words === $bestWords && $count > $bestCount)
                || ($words === $bestWords && $count === $bestCount && mb_strlen($candidate) > mb_strlen($best))) {
                $best = $candidate;
                $bestWords = $words;
                $bestCount = $count;
            }
        }

        return $best;
    }

    /**
     * The last one to four words of the fragment after the last sentence end, each joined with one space.
     *
     * @return list<string>
     */
    private function candidates(string $text): array
    {
        $trimmed = rtrim($text, self::TRIM_CHARACTERS);
        $lastComma = str_ends_with($trimmed, "\u{060C}") || str_ends_with($trimmed, ',');

        if (! $lastComma) {
            return [];
        }

        $fragment = $this->fragment($trimmed);
        $words = preg_split('/\s+/u', trim($fragment, self::TRIM_CHARACTERS), -1, PREG_SPLIT_NO_EMPTY) ?: [];
        $candidates = [];
        $limit = min(self::MAX_WORDS, count($words));

        for ($count = 1; $count <= $limit; $count++) {
            $phrase = (string) preg_replace(self::LEADING_PATTERN, '', implode(' ', array_slice($words, -$count)));

            if (mb_strlen($phrase) >= self::MIN_CHARACTERS) {
                $candidates[] = $phrase;
            }
        }

        return $candidates;
    }

    /**
     * The text after the last sentence end, or the whole text when there is none.
     */
    private function fragment(string $text): string
    {
        $position = -1;
        $length = 0;

        foreach (self::SENTENCE_END as $mark) {
            $found = strrpos($text, $mark);

            if ($found !== false && $found > $position) {
                $position = $found;
                $length = strlen($mark);
            }
        }

        return $position === -1 ? $text : substr($text, $position + $length);
    }

    /**
     * True when the text before a phrase is empty, ends with whitespace or ends with one of the boundary characters.
     */
    private function isPhraseBoundary(string $before): bool
    {
        if ($before === '') {
            return true;
        }

        $lastCharacter = mb_substr($before, -1);

        return preg_match('/^\s$/u', $lastCharacter) === 1 || in_array($lastCharacter, self::BEFORE_PHRASE, true);
    }

    /**
     * A copy of a hadith with a new text and footnote list; every other field is kept.
     *
     * @param  list<OpenItiFootnoteMarker>  $footnotes
     */
    private function withText(OpenItiParsedHadith $hadith, string $text, array $footnotes): OpenItiParsedHadith
    {
        return new OpenItiParsedHadith(
            hadithNumber: $hadith->hadithNumber,
            occurrence: $hadith->occurrence,
            numberFirst: $hadith->numberFirst,
            numberLast: $hadith->numberLast,
            mark: $hadith->mark,
            bookKey: $hadith->bookKey,
            chapterKey: $hadith->chapterKey,
            position: $hadith->position,
            sourceLine: $hadith->sourceLine,
            textAr: $text,
            footnotes: $footnotes,
        );
    }
}
