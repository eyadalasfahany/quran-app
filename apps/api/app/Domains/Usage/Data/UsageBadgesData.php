<?php

declare(strict_types=1);

namespace App\Domains\Usage\Data;

use Spatie\LaravelData\Data;

final class UsageBadgesData extends Data
{
    public function __construct(
        public readonly int $bronze,
        public readonly int $silver,
        public readonly int $gold,
        public readonly int $platinum,
    ) {}
}
