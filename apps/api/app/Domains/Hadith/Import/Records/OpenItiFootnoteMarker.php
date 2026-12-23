<?php

declare(strict_types=1);

namespace App\Domains\Hadith\Import\Records;

/**
 * A footnote marker removed from a hadith text: its number and its character offset in the final text (plan
 * hadith-musnad-ahmad §3, ADR 0112).
 */
final readonly class OpenItiFootnoteMarker
{
    public function __construct(
        public int $number,
        public int $offset,
    ) {}
}
