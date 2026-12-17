<?php

declare(strict_types=1);

namespace App\Domains\Mosques\Http\Requests;

use App\Domains\Mosques\Data\NearbyQueryData;
use Illuminate\Foundation\Http\FormRequest;

final class NearbyMosquesRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $radius = (int) config('mosques.radius_m');

        return [
            'lat' => ['required', 'numeric', 'between:-90,90'],
            'lng' => ['required', 'numeric', 'between:-180,180'],
            'radius' => ['sometimes', 'integer', 'min:1', 'max:'.$radius],
        ];
    }

    public function toData(): NearbyQueryData
    {
        /** @var array{lat: float|int|string, lng: float|int|string, radius?: int} $valid */
        $valid = $this->validated();

        return new NearbyQueryData(
            lat: (float) $valid['lat'],
            lng: (float) $valid['lng'],
            radiusM: (int) ($valid['radius'] ?? config('mosques.radius_m')),
        );
    }
}
