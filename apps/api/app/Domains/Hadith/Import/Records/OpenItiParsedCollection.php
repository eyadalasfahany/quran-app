<?php

declare(strict_types=1);

namespace App\Domains\Hadith\Import\Records;

/**
 * The result of parsing one OpenITI collection file: structure, hadiths and the completeness and markup counts the report
 * needs. Counts and numbers only, plus the text held by the hadiths and titles.
 */
final readonly class OpenItiParsedCollection
{
    /**
     * @param  list<OpenItiParsedBook>  $books
     * @param  list<OpenItiParsedChapter>  $chapters
     * @param  list<OpenItiParsedHadith>  $hadiths
     * @param  list<int>  $otherHeadingLines
     * @param  list<string>  $numberedChapterNumbers  hadith numbers of the units that became chapter titles
     * @param  list<int>  $missing
     * @param  array<int, int>  $duplicates  number => count (above 1)
     * @param  list<int>  $footnoteSequenceBreaks  hadith positions
     * @param  array<int, int>  $footnotesRemoved  footnote number => count
     * @param  int  $displacedOpeningsMoved  hadiths whose opening words were moved back from the next hadith
     * @param  int  $displacedOpeningsEmptied  hadiths left with an empty text by that move
     */
    public function __construct(
        public array $books,
        public array $chapters,
        public array $hadiths,
        public bool $implicitBook,
        public int $prefaceLines,
        public int $excludedBlocks,
        public int $spaceCollapses,
        public array $otherHeadingLines,
        public int $leadInLines,
        public int $leadInHadiths,
        public int $trailingLines,
        public int $titleContinuations,
        public int $htmlTagsRemoved,
        public int $numberedChapterTitles,
        public array $numberedChapterNumbers,
        public int $unprefixedLines,
        public array $missing,
        public array $duplicates,
        public int $orderBreaks,
        public array $footnoteSequenceBreaks,
        public array $footnotesRemoved,
        public int $emptyText,
        public int $displacedOpeningsMoved,
        public int $displacedOpeningsEmptied,
    ) {}
}
