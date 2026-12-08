<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Data;

use App\Domains\Fiqh\Enums\FiqhBranch;
use Spatie\LaravelData\Data;

final class FiqhAnswerData extends Data
{
    /**
     * @param  list<FiqhSectionData>  $sections
     * @param  list<FiqhBranch>|null  $narrowedTo  the branches the user named; the answer lists only these (ADR 0114)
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
        public readonly ?array $narrowedTo = null,
    ) {}
}
