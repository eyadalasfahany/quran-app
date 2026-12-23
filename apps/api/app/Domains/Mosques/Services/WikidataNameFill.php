<?php

declare(strict_types=1);

namespace App\Domains\Mosques\Services;

/**
 * Fills a name from Wikidata when the points are the same building (ADR 0122).
 * An Arabic Wikidata label is stored even when the building already has a name in another language.
 * An Arabic name already on the building is left as it is. A Wikidata point with no neighbour is not added.
 *
 * @phpstan-type MosqueRow array{id: string, name_ar: string|null, name: string|null, lat: float, lng: float}
 */
final class WikidataNameFill
{
    public const MATCH_METRES = 80;

    private const EARTH_RADIUS_M = 6_371_000;

    /**
     * @param  list<MosqueRow>  $rows
     * @param  list<MosqueRow>  $wikidata
     * @return list<MosqueRow>
     */
    public function fill(array $rows, array $wikidata): array
    {
        $pairs = [];

        foreach ($rows as $rowIndex => $row) {
            if ($this->present($row['name_ar']) !== null) {
                continue;
            }

            $needsAnyName = $this->present($row['name']) === null;

            foreach ($wikidata as $wikidataIndex => $item) {
                $arabic = $this->present($item['name_ar']);
                $other = $this->present($item['name']);
                if ($arabic === null && ! ($needsAnyName && $other !== null)) {
                    continue;
                }

                $distance = $this->metres($row['lat'], $row['lng'], $item['lat'], $item['lng']);
                if ($distance > self::MATCH_METRES) {
                    continue;
                }

                $pairs[] = [$distance, $rowIndex, $wikidataIndex, $arabic, $other];
            }
        }

        usort($pairs, fn (array $a, array $b): int => $a[0] <=> $b[0]);

        $usedRows = [];
        $usedWikidata = [];

        foreach ($pairs as $pair) {
            [, $rowIndex, $wikidataIndex, $arabic, $other] = $pair;
            if (isset($usedRows[$rowIndex]) || isset($usedWikidata[$wikidataIndex])) {
                continue;
            }

            $usedRows[$rowIndex] = true;
            $usedWikidata[$wikidataIndex] = true;
            $row = $rows[$rowIndex];
            $rows[$rowIndex] = [
                'id' => $row['id'],
                'name_ar' => $arabic ?? $row['name_ar'],
                'name' => $this->present($row['name']) ?? $other ?? $row['name'],
                'lat' => $row['lat'],
                'lng' => $row['lng'],
            ];
        }

        return $rows;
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
