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

    /** Half a rounded cell (0.0005°) plus room for the rounding itself, so a cell's rows cover every reader in it. */
    private const CELL_PADDING_DEGREES = 0.001;

    /**
     * The cache holds the rows of a cell about 100 m wide as plain arrays: the cache store refuses to rebuild objects
     * (`serializable_classes`). Distances are measured for each reader, so neighbours never share a "nearest".
     */
    public function around(NearbyQueryData $query): NearbyMosquesData
    {
        $version = (int) Cache::get(MosqueImporter::VERSION_KEY, 0);
        $key = sprintf(
            'mosques.rows.%d.%s.%s.%d',
            $version,
            number_format(round($query->lat, 3), 3, '.', ''),
            number_format(round($query->lng, 3), 3, '.', ''),
            $query->radiusM,
        );

        $cached = Cache::get($key);
        if (is_array($cached)) {
            /** @var list<array{id: string, name_ar: string|null, name: string|null, lat: float, lng: float}> $cached */
            return new NearbyMosquesData(available: true, mosques: $this->within($query, $cached));
        }

        if (! Mosque::query()->exists()) {
            return new NearbyMosquesData(available: false, mosques: []);
        }

        $rows = $this->candidates($query);
        Cache::put($key, $rows, (int) config('mosques.cache_seconds'));

        return new NearbyMosquesData(available: true, mosques: $this->within($query, $rows));
    }

    /**
     * A box around the reader, so a country-sized table is not loaded for one search.
     *
     * @return list<array{id: string, name_ar: string|null, name: string|null, lat: float, lng: float}>
     */
    private function candidates(NearbyQueryData $query): array
    {
        $latDelta = $query->radiusM / self::METRES_PER_DEGREE + self::CELL_PADDING_DEGREES;
        $cosine = cos(deg2rad($query->lat));
        $lngDelta = $query->radiusM / (self::METRES_PER_DEGREE * max($cosine, 0.01)) + self::CELL_PADDING_DEGREES;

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
