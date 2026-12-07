<?php

declare(strict_types=1);

namespace App\Domains\Hadith\Import\Records;

/**
 * A book heading of a parsed OpenITI collection. Key and position are its ordinal in the file (the implicit book is 0).
 */
final readonly class OpenItiParsedBook
{
    public function __construct(
        public int $key,
        public string $titleAr,
        public int $position,
    ) {}
}
