<?php

declare(strict_types=1);

namespace App\Domains\Usage\Data;

use Spatie\LaravelData\Data;

/**
 * A metric summed over one day, across platforms and proofs.
 */
final class UsageDailySumData extends Data
{
    public function __construct(
        public readonly string $date,
        public readonly string $metric,
        public readonly int $value,
        public readonly int $reports,
    ) {}
}
