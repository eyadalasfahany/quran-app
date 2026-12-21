<?php

declare(strict_types=1);

namespace App\Domains\Zakat\Services;

use App\Domains\Zakat\Models\ZakatPriceSnapshot;
use App\Integrations\MetalPrices\MetalPriceQuote;
use Carbon\CarbonImmutable;

final class ZakatPriceSnapshots
{
    public function record(MetalPriceQuote $quote, CarbonImmutable $fetchedAt): ZakatPriceSnapshot
    {
        return ZakatPriceSnapshot::query()->create([
            'gold_usd_per_gram' => $quote->goldUsdPerGram,
            'silver_usd_per_gram' => $quote->silverUsdPerGram,
            'usd_rates' => array_intersect_key($quote->usdRates, array_flip(ZakatPriceSnapshot::CURRENCIES)),
            'fetched_at' => $fetchedAt,
        ]);
    }

    public function latest(): ?ZakatPriceSnapshot
    {
        return ZakatPriceSnapshot::query()
            ->orderByDesc('fetched_at')
            ->orderByDesc('id')
            ->first();
    }

    public function pruneBefore(CarbonImmutable $cutoff): int
    {
        return ZakatPriceSnapshot::query()->where('fetched_at', '<', $cutoff)->delete();
    }
}
