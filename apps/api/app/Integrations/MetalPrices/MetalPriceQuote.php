<?php

declare(strict_types=1);

namespace App\Integrations\MetalPrices;

use Carbon\CarbonImmutable;

final readonly class MetalPriceQuote
{
    /**
     * @param  array<string, float>  $usdRates  units of each currency per 1 USD, keyed by ISO code
     */
    public function __construct(
        public float $goldUsdPerGram,
        public float $silverUsdPerGram,
        public array $usdRates,
        public CarbonImmutable $quotedAt,
    ) {}
}
