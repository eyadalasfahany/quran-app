<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Data;

use Spatie\LaravelData\Data;

final class FiqhAnswerData extends Data
{
    /**
     * @param  list<FiqhSectionData>  $sections
     */
    public function __construct(
        public readonly string $question,
        public readonly ?FiqhSummaryData $summary,
        public readonly bool $summaryDropped,
        public readonly bool $summaryPending,
        public readonly array $sections,
        public readonly float $elapsedSeconds,
        public readonly int $apiRequests,
        public readonly bool $focusPending = false,
    ) {}
}
