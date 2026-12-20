<?php

declare(strict_types=1);

namespace App\Domains\WordMeanings\Data;

use Spatie\LaravelData\Data;

/**
 * One entry of the word meanings CSV (ADR 0123). WORD and MEANING are exact substrings of the source line.
 */
final class WordMeaningEntry extends Data
{
    public function __construct(
        public readonly int $id,
        public readonly int $verseId,
        public readonly int $ordinal,
        public readonly int $firstVerseId,
        public readonly int $firstPosition,
        public readonly int $lastVerseId,
        public readonly int $lastPosition,
        public readonly string $word,
        public readonly string $meaning,
    ) {}
}
