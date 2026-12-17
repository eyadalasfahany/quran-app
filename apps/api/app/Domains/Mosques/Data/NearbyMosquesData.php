<?php

declare(strict_types=1);

namespace App\Domains\Mosques\Data;

use Spatie\LaravelData\Data;

/** The nearby list. `available` is false when this server has no extract to read. */
final class NearbyMosquesData extends Data
{
    /**
     * @param  list<MosqueData>  $mosques
     */
    public function __construct(
        public readonly bool $available,
        public readonly array $mosques,
    ) {}
}
