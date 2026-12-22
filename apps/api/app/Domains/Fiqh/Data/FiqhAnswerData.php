<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Data;

use App\Domains\Fiqh\Enums\FiqhAnswerMode;
use App\Domains\Fiqh\Enums\FiqhBranch;
use Spatie\LaravelData\Data;

final class FiqhAnswerData extends Data
{
    /**
     * @param  list<FiqhSectionData>  $sections
     * @param  list<FiqhBranch>|null  $narrowedTo  the branches the user named; the answer lists only these (ADR 0114)
     * @param  list<string>  $offers  follow-up questions shown as buttons after the answer (ADR 0127)
     * @param  list<FiqhBranch>  $pendingSections  sections still being searched while the first ones are shown (ADR 0131)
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
        /** fast: the nearest quotes with evidence, not every madhhab's view (ADR 0114) */
        public readonly FiqhAnswerMode $mode = FiqhAnswerMode::Detailed,
        /** true when the asker unticked sources: only the ticked branches are listed */
        public readonly bool $filtered = false,
        public readonly array $offers = [],
        public readonly array $pendingSections = [],
    ) {}
}
