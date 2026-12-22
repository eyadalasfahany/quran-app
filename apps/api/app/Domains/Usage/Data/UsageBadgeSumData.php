<?php

declare(strict_types=1);

namespace App\Domains\Usage\Data;

use Spatie\LaravelData\Data;

final class UsageBadgeSumData extends Data
{
    public function __construct(
        public readonly string $badgeId,
        public readonly int $earned,
    ) {}
}
