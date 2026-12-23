<?php

declare(strict_types=1);

use App\Domains\Content\Models\Resource;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\ParallelTesting;

/*
| Riwayah text packs (ADR 0100). The tests read the committed files under resources/riwayah-text/ (no network) and never print
| their text: they compare counts, hashes and booleans. A test that breaks a file works on a copy in storage/app/testing, so the
| committed folder is never changed.
*/

/** A fresh copy of the committed riwayah text folder, private to this test process. */
function riwayahTextCopy(): string
{
    $directory = riwayahTextTestRoot().'/'.bin2hex(random_bytes(6));
    File::copyDirectory(resource_path('riwayah-text'), $directory);

    return $directory;
}

function riwayahTextUse(string $directory): void
{
    config(['riwayah-text.path' => $directory]);
}

function riwayahTextCleanup(): void
{
    File::deleteDirectory(riwayahTextTestRoot());
}

function riwayahTextTestRoot(): string
{
    $token = ParallelTesting::token();

    return storage_path('app/testing/riwayah-text-'.($token === false ? 'single' : $token));
}

/**
 * @return array<string, mixed>
 */
function riwayahTextManifest(string $directory): array
{
    return json_decode((string) file_get_contents($directory.'/manifest.json'), true, 512, JSON_THROW_ON_ERROR);
}

/**
 * @param  array<string, mixed>  $manifest
 */
function riwayahTextWriteManifest(string $directory, array $manifest): void
{
    file_put_contents($directory.'/manifest.json', json_encode($manifest, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
}

/**
 * Points a manifest entry (text or font) at the file's current size and SHA-256, after a test changed the file.
 */
function riwayahTextRecordFile(string $directory, string $key, string $part): void
{
    $manifest = riwayahTextManifest($directory);
    $file = $directory.'/'.$manifest['riwayat'][$key][$part]['file'];
    $bytes = (string) file_get_contents($file);

    $manifest['riwayat'][$key][$part]['bytes'] = strlen($bytes);
    $manifest['riwayat'][$key][$part]['sha256'] = hash('sha256', $bytes);
    riwayahTextWriteManifest($directory, $manifest);
}

function riwayahTextResource(string $key, int $version = 1): Resource
{
    return Resource::factory()->create([
        'source_id' => DB::table('content_sources')->where('code', 'itqan-riwayah-text')->value('id'),
        'group' => 'riwayah_text',
        'source_key' => $key,
        'version' => $version,
        'is_active' => true,
    ]);
}
