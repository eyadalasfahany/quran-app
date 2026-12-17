<?php

declare(strict_types=1);

namespace App\Domains\Mosques\Services;

/**
 * Reads the mosque extract we host. A missing file means the list is off, not that the area has no mosques.
 *
 * @phpstan-type ExtractRow array{id: string, name_ar: string|null, name: string|null, lat: float, lng: float}
 */
final class MosqueExtractReader
{
    /**
     * @return list<ExtractRow>|null
     */
    public function read(string $path): ?array
    {
        if (! is_file($path)) {
            return null;
        }

        $contents = file_get_contents($path);
        if ($contents === false) {
            return null;
        }

        $decoded = json_decode($contents, true);
        if (! is_array($decoded)) {
            return null;
        }

        $rows = [];
        foreach ($decoded as $row) {
            if (! is_array($row)) {
                continue;
            }
            $id = $row['id'] ?? null;
            $lat = $row['lat'] ?? null;
            $lng = $row['lng'] ?? null;
            if (! is_string($id) || $id === '' || ! is_numeric($lat) || ! is_numeric($lng)) {
                continue;
            }
            $rows[] = [
                'id' => $id,
                'name_ar' => is_string($row['name_ar'] ?? null) ? $row['name_ar'] : null,
                'name' => is_string($row['name'] ?? null) ? $row['name'] : null,
                'lat' => (float) $lat,
                'lng' => (float) $lng,
            ];
        }

        return $rows;
    }
}
