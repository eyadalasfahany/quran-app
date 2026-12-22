<?php

declare(strict_types=1);

namespace App\Domains\Usage\Data;

use Spatie\LaravelData\Data;

final class UsageActivityData extends Data
{
    public function __construct(
        public readonly int $pages,
        public readonly int $ayahs,
        public readonly int $readingMinutes,
        public readonly int $listeningMinutes,
        public readonly int $tasbih,
        public readonly int $azkarSessions,
        public readonly int $hadithRead,
        public readonly int $duasRead,
    ) {}
}
