<?php

declare(strict_types=1);

use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\ParallelTesting;

/*
| Test-only Itqan manifest (ADR 0124). Every file is a placeholder («قارئ تجريبي» names, FIXTURE hashes). The real committed
| manifest is never used by these tests: the config is pointed at the file written here. Helpers carry the itqan prefix
| because Pest test helpers are global across the suite.
*/

/**
 * Writes a manifest with the given recitations and points config quran.itqan_manifest_path at it.
 *
 * @param  list<array<string, mixed>>  $recitations
 */
function itqanTestManifest(array $recitations, string $source = 'itqan'): string
{
    $dir = storage_path('framework/testing/itqan-'.(ParallelTesting::token() ?: 'serial'));
    File::ensureDirectoryExists($dir);

    $path = $dir.'/manifest-'.bin2hex(random_bytes(4)).'.json';
    File::put($path, json_encode([
        'schema' => 1,
        'source' => $source,
        'public_base' => 'https://audio.example.test',
        'generated_at' => '2026-12-18T00:00:00Z',
        'moshafs' => $recitations,
    ], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));

    config(['quran.itqan_manifest_path' => $path]);

    return $path;
}

/**
 * One valid Itqan recitation (manifest moshaf shape) with placeholder names and one file per surah. The key prefix is
 * audio/itqan/. Overrides are merged over the defaults.
 *
 * @param  list<int>  $surahs
 * @param  array<string, mixed>  $overrides
 * @return array<string, mixed>
 */
function itqanTestRecitation(int $id, array $surahs, array $overrides = []): array
{
    $files = [];

    foreach ($surahs as $surah) {
        $sha256 = hash('sha256', "itqan-fixture-{$id}-{$surah}");
        $key = sprintf('audio/itqan/%d/%03d-%s.mp3', $id, $surah, substr($sha256, 0, 16));

        $files[] = [
            'surah' => $surah,
            'key' => $key,
            'url' => 'https://audio.example.test/'.$key,
            'sha256' => $sha256,
            'bytes' => 3000 + $surah,
            'duration_ms' => 120_000 + $surah,
        ];
    }

    return array_merge([
        'moshaf_id' => $id,
        'reciter_id' => $id,
        'name_ar' => 'قارئ تجريبي '.$id,
        'name_en' => 'Fixture Itqan Recitation '.$id,
        'riwayah' => 'حفص عن عاصم',
        'moshaf_name' => 'حفص عن عاصم',
        'source_version' => '1.0',
        'quality' => 'default',
        'surah_list' => $surahs,
        'files' => $files,
    ], $overrides);
}
