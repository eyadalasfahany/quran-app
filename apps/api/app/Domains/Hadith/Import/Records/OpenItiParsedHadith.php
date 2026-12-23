<?php

declare(strict_types=1);

namespace App\Domains\Hadith\Import\Records;

/**
 * One hadith of a parsed OpenITI collection: its number as printed (with «sub» or «dots» forms), its text after the
 * closed markup list, and the footnote markers that were removed from it.
 */
final readonly class OpenItiParsedHadith
{
    /**
     * @param  list<OpenItiFootnoteMarker>  $footnotes
     */
    public function __construct(
        public string $hadithNumber,
        public int $occurrence,
        public ?int $numberFirst,
        public ?int $numberLast,
        public ?string $mark,
        public int $bookKey,
        public ?int $chapterKey,
        public int $position,
        public int $sourceLine,
        public string $textAr,
        public array $footnotes,
    ) {}
}
