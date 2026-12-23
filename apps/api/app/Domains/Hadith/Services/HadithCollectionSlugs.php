<?php

declare(strict_types=1);

namespace App\Domains\Hadith\Services;

/**
 * The canonical collection slugs, split by where their text comes from (plan hadith-musnad-ahmad §4). The nineteen slugs of
 * config('hadith.collections') are ten fawazahmed0 collections and nine OpenITI collections. A slug is OpenITI when it has an
 * entry in config('hadith.openiti_collections'); every other slug is fawazahmed0's. Order is config order.
 */
final class HadithCollectionSlugs
{
    /**
     * @return list<string>
     */
    public static function all(): array
    {
        $slugs = [];

        foreach ((array) config('hadith.collections', []) as $slug) {
            if (is_string($slug)) {
                $slugs[] = $slug;
            }
        }

        return $slugs;
    }

    /**
     * @return list<string>
     */
    public static function openiti(): array
    {
        $openiti = array_map(strval(...), array_keys((array) config('hadith.openiti_collections', [])));

        return array_values(array_filter(self::all(), static fn (string $slug): bool => in_array($slug, $openiti, true)));
    }

    /**
     * @return list<string>
     */
    public static function fawaz(): array
    {
        return array_values(array_filter(self::all(), static fn (string $slug): bool => ! self::isOpenIti($slug)));
    }

    public static function isOpenIti(string $slug): bool
    {
        return in_array($slug, self::openiti(), true);
    }
}
