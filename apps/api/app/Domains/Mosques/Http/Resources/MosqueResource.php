<?php

declare(strict_types=1);

namespace App\Domains\Mosques\Http\Resources;

use App\Domains\Mosques\Data\MosqueData;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @property MosqueData $resource
 */
final class MosqueResource extends JsonResource
{
    /**
     * @return array{id: string, name: string|null, lat: float, lng: float, distance_m: int}
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->resource->id,
            'name' => $this->resource->name,
            'lat' => $this->resource->lat,
            'lng' => $this->resource->lng,
            'distance_m' => $this->resource->distanceM,
        ];
    }
}
