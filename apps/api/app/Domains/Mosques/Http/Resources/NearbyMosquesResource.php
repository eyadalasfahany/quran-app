<?php

declare(strict_types=1);

namespace App\Domains\Mosques\Http\Resources;

use App\Domains\Mosques\Data\NearbyMosquesData;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @property NearbyMosquesData $resource
 */
final class NearbyMosquesResource extends JsonResource
{
    public static $wrap = null;

    public const ATTRIBUTION = '© OpenStreetMap contributors · © Wikidata contributors';

    /**
     * @return array{available: bool, attribution: string, mosques: mixed}
     */
    public function toArray(Request $request): array
    {
        return [
            'available' => $this->resource->available,
            'attribution' => self::ATTRIBUTION,
            'mosques' => MosqueResource::collection($this->resource->mosques),
        ];
    }
}
