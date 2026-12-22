<?php

declare(strict_types=1);

namespace App\Domains\Usage\Data;

use Spatie\LaravelData\Data;

/**
 * One metric row of one day, platform and proof, ready to add up.
 */
final class UsageTotalRowData extends Data
{
    public function __construct(
        public readonly string $date,
        public readonly string $platform,
        public readonly bool $proven,
        public readonly string $metric,
        public readonly int $value,
        public readonly int $reports,
    ) {}
}
