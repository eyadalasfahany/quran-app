<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Data;

use Spatie\LaravelData\Data;

final class FiqhSectionCountsData extends Data
{
    public function __construct(
        public readonly int $dropped,
        public readonly int $rejected,
    ) {}
}
