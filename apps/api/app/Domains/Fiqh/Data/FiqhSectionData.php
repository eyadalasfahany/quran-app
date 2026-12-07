<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Data;

use App\Domains\Fiqh\Enums\FiqhBranch;
use App\Domains\Fiqh\Enums\FiqhSectionStatus;
use Spatie\LaravelData\Data;

final class FiqhSectionData extends Data
{
    /**
     * @param  list<FiqhQuoteData>  $quotes
     * @param  list<string>  $nearest  pointers only, never quotes
     */
    public function __construct(
        public readonly FiqhBranch $branch,
        public readonly FiqhSectionStatus $status,
        public readonly array $quotes,
        public readonly array $nearest,
        public readonly ?string $error,
        public readonly FiqhSectionCountsData $counts,
        /** @var list<FiqhNearestPassageData> */
        public readonly array $nearestPassages = [],
    ) {}
}
