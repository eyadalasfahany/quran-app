<?php

declare(strict_types=1);

namespace App\Domains\Mosques\Data;

use Spatie\LaravelData\Data;

/** One mosque inside the requested radius. `name` is null when the source has none. */
final class MosqueData extends Data
{
    public function __construct(
        public readonly string $id,
        public readonly ?string $name,
        public readonly float $lat,
        public readonly float $lng,
        public readonly int $distanceM,
    ) {}
}
