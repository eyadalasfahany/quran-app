<?php

declare(strict_types=1);

namespace App\Domains\Usage\Data;

use Spatie\LaravelData\Data;

/**
 * One badge's count of one day, platform and proof, ready to add up.
 */
final class UsageBadgeRowData extends Data
{
    public function __construct(
        public readonly string $date,
        public readonly string $platform,
        public readonly bool $proven,
        public readonly string $badgeId,
        public readonly int $earned,
    ) {}
}
