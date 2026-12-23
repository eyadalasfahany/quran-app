<?php

declare(strict_types=1);

namespace App\Domains\Notifications\Data;

use Spatie\LaravelData\Data;

final class PushReachData extends Data
{
    public function __construct(
        public readonly int $total,
        public readonly int $ios,
        public readonly int $android,
        public readonly int $arabic,
        public readonly int $english,
    ) {}
}
