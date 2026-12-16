<?php

declare(strict_types=1);

namespace App\Domains\Mushaf\Sources;

use App\Domains\Content\Packs\PackBuildException;
use App\Domains\Mushaf\Exceptions\SvgMushafSourceException;
use App\Domains\Mushaf\Records\TajweedOverlayMap;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Http;

/**
 * Serves one pinned quran.ws letter page for the tajweed overlay (ADR 0121). A cached copy is kept under
 * storage/app/tajweed-letters/{version}/NNN.svg. Every read checks the digest the map pins: a cached copy that no longer matches is
 * dropped and fetched again, and a fresh copy that does not match throws, so a changed page is never built from.
 */
final class TajweedLetterPageDownloader
{
    private const int TIMEOUT_SECONDS = 60;

    private const int CONNECT_TIMEOUT_SECONDS = 10;

    private const int RETRIES = 3;

    private const int RETRY_DELAY_MILLISECONDS = 500;

    /**
     * @throws SvgMushafSourceException when the fresh copy does not match the map's digest
     * @throws PackBuildException when the map has no such page
     */
    public function bytes(TajweedOverlayMap $map, int $page): string
    {
        $expected = $map->sha256($page);
        $cache = $this->cachePath($map, $page);

        if (is_file($cache)) {
            $cached = (string) file_get_contents($cache);

            if (hash_equals($expected, hash('sha256', $cached))) {
                return $cached;
            }

            File::delete($cache);
        }

        $bytes = $this->download($map->url($page), $page);

        if (! hash_equals($expected, hash('sha256', $bytes))) {
            throw new SvgMushafSourceException(sprintf('The letter page %d does not match the sha256 pinned in the tajweed map. Nothing is built from it.', $page));
        }

        File::ensureDirectoryExists(dirname($cache));
        File::put($cache, $bytes);

        return $bytes;
    }

    private function cachePath(TajweedOverlayMap $map, int $page): string
    {
        return storage_path(sprintf('app/tajweed-letters/%s/%03d.svg', $map->lettersVersion, $page));
    }

    /**
     * @throws SvgMushafSourceException
     */
    private function download(string $url, int $page): string
    {
        try {
            $response = Http::withUserAgent('Taybah/1.0')
                ->timeout(self::TIMEOUT_SECONDS)
                ->connectTimeout(self::CONNECT_TIMEOUT_SECONDS)
                ->retry(self::RETRIES, self::RETRY_DELAY_MILLISECONDS, throw: false)
                ->get($url);
        } catch (ConnectionException) {
            throw new SvgMushafSourceException(sprintf('The letter page %d could not be reached.', $page));
        }

        if ($response->status() !== 200) {
            throw new SvgMushafSourceException(sprintf('The letter page %d answered HTTP %d.', $page, $response->status()));
        }

        return $response->body();
    }
}
