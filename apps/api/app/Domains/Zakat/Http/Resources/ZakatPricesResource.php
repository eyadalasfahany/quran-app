<?php

declare(strict_types=1);

namespace App\Domains\Zakat\Http\Resources;

use App\Domains\Zakat\Models\ZakatPriceSnapshot;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @property ZakatPriceSnapshot $resource
 */
final class ZakatPricesResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array{fetched_at: string, gold_usd_per_gram: float, silver_usd_per_gram: float, usd_rates: array<string, float>}
     */
    public function toArray(Request $request): array
    {
        return [
            'fetched_at' => $this->resource->fetched_at->toIso8601String(),
            'gold_usd_per_gram' => $this->resource->gold_usd_per_gram,
            'silver_usd_per_gram' => $this->resource->silver_usd_per_gram,
            'usd_rates' => $this->resource->usd_rates,
        ];
    }
}
