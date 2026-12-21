<?php

declare(strict_types=1);

use Illuminate\Support\Facades\File;

/*
| Test-only riwayah ayah counts (ADR 0124, step 13). Numbers only: the file is written under resources/riwayah/testing/ and
| the config is pointed at it, so the real committed numbers file is never used here. Each call writes a new random file
| name, because RiwayahAyahs caches per path. Chapters 1, 2, 108 and 112 only; counts are placeholders.
*/

/**
 * @param  array<string, array<string, array{first: int, words: list<int>}>>  $riwayat
 */
function riwayahTestNumbers(array $riwayat, ?string $commit = null): void
{
    $relative = 'riwayah/testing/numbers-'.bin2hex(random_bytes(6)).'.json';
    $document = [
        'format' => 1,
        'commit' => $commit ?? (string) config('mushaf.quran_text.commit'),
        'files' => [],
        'riwayat' => $riwayat,
    ];

    File::ensureDirectoryExists(resource_path('riwayah/testing'));
    file_put_contents(resource_path($relative), json_encode($document, JSON_THROW_ON_ERROR));
    config(['quran.recitation_timings.riwayah_ayahs' => $relative]);
}

/**
 * The standard fixture. Shu'bah has ayah 1 first in every surah; Warsh and Qalun have an unnumbered ayah 0 in chapter 1.
 */
function riwayahTestStandardNumbers(): void
{
    $surahs = static fn (int $firstOfOne): array => [
        '1' => ['first' => $firstOfOne, 'words' => $firstOfOne === 0 ? [4, 2, 2, 2, 2, 2, 2, 2] : [2, 2, 2, 2, 2, 2, 2]],
        '2' => ['first' => 1, 'words' => [2, 2, 2]],
        '108' => ['first' => 1, 'words' => [2, 2, 2]],
        '112' => ['first' => 1, 'words' => [2, 2, 2, 2]],
    ];

    riwayahTestNumbers([
        'shubah' => $surahs(1),
        'warsh' => $surahs(0),
        'qalun' => $surahs(0),
    ]);
}

function riwayahTestCleanup(): void
{
    File::deleteDirectory(resource_path('riwayah/testing'));
}
