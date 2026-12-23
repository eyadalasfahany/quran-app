<?php

declare(strict_types=1);

namespace App\Domains\Hadith\Import\Records;

/**
 * A chapter heading of a parsed OpenITI collection, under one book.
 */
final readonly class OpenItiParsedChapter
{
    public function __construct(
        public int $key,
        public int $bookKey,
        public string $titleAr,
        public int $position,
    ) {}
}
