<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Data;

use Spatie\LaravelData\Data;

final class FiqhSummaryData extends Data
{
    /**
     * @param  list<FiqhSummarySentenceData>  $sentences
     */
    public function __construct(
        public readonly array $sentences,
    ) {}
}
