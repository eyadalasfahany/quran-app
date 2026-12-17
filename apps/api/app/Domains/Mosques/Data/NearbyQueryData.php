<?php

declare(strict_types=1);

namespace App\Domains\Mosques\Data;

use Spatie\LaravelData\Data;

/** The point the reader is standing at, and how far to look. */
final class NearbyQueryData extends Data
{
    public function __construct(
        public readonly float $lat,
        public readonly float $lng,
        public readonly int $radiusM,
    ) {}
}
