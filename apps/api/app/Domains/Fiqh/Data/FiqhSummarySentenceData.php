<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Data;

use Spatie\LaravelData\Data;

final class FiqhSummarySentenceData extends Data
{
    /**
     * @param  list<int>  $cites  quote numbers
     */
    public function __construct(
        public readonly string $text,
        public readonly array $cites,
    ) {}
}
