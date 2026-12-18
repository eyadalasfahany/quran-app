<?php

declare(strict_types=1);

namespace App\Domains\WordMeanings\Data;

use Spatie\LaravelData\Data;

/** Validated entries in source order, ready for persistence. */
final class WordMeaningsImportPlan extends Data
{
    /**
     * @param  list<WordMeaningEntry>  $entries
     */
    public function __construct(
        public readonly string $sourceSha256,
        public readonly array $entries,
    ) {}
}
