<?php

declare(strict_types=1);

namespace App\Domains\Mosques\Services;

use App\Domains\Mosques\Data\MosqueData;
use App\Domains\Mosques\Data\NearbyMosquesData;
use App\Domains\Mosques\Data\NearbyQueryData;
use App\Domains\Mosques\Models\Mosque;
use Illuminate\Support\Facades\Cache;

/**
 * Mosques from the table we host, within the reader's radius (ADR 0122).
 * An empty table means the import has not run, which is not an empty neighbourhood.
 */
final class NearbyMosques
{
    private const EARTH_RADIUS_M = 6_371_000;

    /** Metres in one degree of latitude. Longitude is scaled by cos(latitude). */
    private const METRES_PER_DEGREE = 111_320;

    public function around(NearbyQueryData $query): NearbyMosquesData
    {
        $version = (int) Cache::get(MosqueImporter::VERSION_KEY, 0);
        $key = sprintf(
            'mosques.%d.%s.%s.%d',
            $version,
            number_format(round($query->lat, 3), 3, '.', ''),
            number_format(round($query->lng, 3), 3, '.', ''),
            $query->radiusM,
        );

        $cached = Cache::get($key);
        if ($cached instanceof NearbyMosquesData) {
            return $cached;
        }

        if (! Mosque::query()->exists()) {
            return new NearbyMosquesData(available: false, mosques: []);
        }

        $mosques = $this->within($query, $this->candidates($query));
        $result = new NearbyMosquesData(available: true, mosques: $mosques);
        Cache::put($key, $result, (int) config('mosques.cache_seconds'));

        return $result;
    }

    /**
     * A box around the reader, so a country-sized table is not loaded for one search.
     *
     * @return list<array{id: string, name_ar: string|null, name: string|null, lat: float, lng: float}>
     */
    private function candidates(NearbyQueryData $query): array
    {
        $latDelta = $query->radiusM / self::METRES_PER_DEGREE;
        $cosine = cos(deg2rad($query->lat));
        $lngDelta = $query->radiusM / (self::METRES_PER_DEGREE * max($cosine, 0.01));

        $rows = Mosque::query()
            ->whereBetween('lat', [$query->lat - $latDelta, $query->lat + $latDelta])
            ->whereBetween('lng', [$query->lng - $lngDelta, $query->lng + $lngDelta])
            ->get(['id', 'name_ar', 'name', 'lat', 'lng'])
            ->map(fn (Mosque $mosque): array => [
                'id' => $mosque->id,
                'name_ar' => $mosque->name_ar,
                'name' => $mosque->name,
                'lat' => (float) $mosque->lat,
                'lng' => (float) $mosque->lng,
            ])
            ->all();

        return array_values($rows);
    }

    /**
     * @param  list<array{id: string, name_ar: string|null, name: string|null, lat: float, lng: float}>  $rows
     * @return list<MosqueData>
     */
    private function within(NearbyQueryData $query, array $rows): array
    {
        $limit = (int) config('mosques.limit');
        $found = [];

        foreach ($rows as $row) {
            $distance = $this->metres($query->lat, $query->lng, $row['lat'], $row['lng']);
            if ($distance > $query->radiusM) {
                continue;
            }
            $found[] = new MosqueData(
                id: $row['id'],
                name: $this->name($row['name_ar'], $row['name']),
                lat: $row['lat'],
                lng: $row['lng'],
                distanceM: $distance,
            );
        }

        usort($found, function (MosqueData $a, MosqueData $b): int {
            return $a->distanceM <=> $b->distanceM ?: $a->id <=> $b->id;
        });

        return array_slice($found, 0, $limit);
    }

    private function name(?string $arabic, ?string $other): ?string
    {
        $arabic = $this->present($arabic);

        return $arabic ?? $this->present($other);
    }

    private function present(?string $value): ?string
    {
        if ($value === null) {
            return null;
        }
        $trimmed = trim($value);

        return $trimmed === '' ? null : $trimmed;
    }

    private function metres(float $lat1, float $lng1, float $lat2, float $lng2): int
    {
        $latDelta = deg2rad($lat2 - $lat1);
        $lngDelta = deg2rad($lng2 - $lng1);
        $a = sin($latDelta / 2) ** 2
            + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($lngDelta / 2) ** 2;

        return (int) round(self::EARTH_RADIUS_M * 2 * atan2(sqrt($a), sqrt(1 - $a)));
    }
}
