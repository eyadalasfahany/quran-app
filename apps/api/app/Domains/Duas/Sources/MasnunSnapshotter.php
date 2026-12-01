<?php

declare(strict_types=1);

namespace App\Domains\Duas\Sources;

use App\Domains\Duas\Exceptions\DuasSourceException;
use App\Integrations\MasnunDua\MasnunDuaClient;
use App\Integrations\MasnunDua\MasnunDuaRequestException;
use Illuminate\Support\Facades\File;

/**
 * Fetches the pinned islamicapi/masnun-dua files as received, records each file's SHA-256 in manifest.json and checks the
 * manifest against its pin in config (ADR 0105 step 2, the fawazahmed0 pattern of ADR 0042).
 */
final class MasnunSnapshotter
{
    private const string MANIFEST = 'manifest.json';

    public function __construct(
        private readonly MasnunDuaClient $client,
        private readonly MasnunSnapshotReader $reader,
    ) {}

    /**
     * @return array{directory: string, files: int, manifest_sha256: string, fetched: int}
     *
     * @throws DuasSourceException
     * @throws MasnunDuaRequestException
     */
    public function take(): array
    {
        $directory = $this->reader->directory();
        File::ensureDirectoryExists($directory);

        $recorded = $this->recordedManifest($directory);
        $manifest = [];
        $fetched = 0;

        foreach ($this->paths() as $path) {
            $target = $directory.'/'.$path;

            if (File::isFile($target)) {
                $hash = hash('sha256', (string) File::get($target));

                if (isset($recorded[$path]) && ! hash_equals($recorded[$path], $hash)) {
                    throw new DuasSourceException('The Masnun file ['.$path.'] does not match its manifest hash; delete the snapshot directory to fetch it again.');
                }

                $manifest[$path] = $hash;

                continue;
            }

            if ($fetched > 0) {
                $this->pause();
            }

            $bytes = $this->client->fetch($path);
            $this->assertJson($path, $bytes);
            $this->write($target, $bytes);
            $manifest[$path] = hash('sha256', $bytes);
            $fetched++;
        }

        ksort($manifest);
        $json = json_encode($manifest, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR)."\n";
        $manifestSha = hash('sha256', $json);
        $pin = config('duas.masnun.manifest_sha256');

        if (is_string($pin) && $pin !== '' && ! hash_equals($pin, $manifestSha)) {
            throw new DuasSourceException('The Masnun manifest does not match its pin in config (duas.masnun.manifest_sha256); the manifest was not written.');
        }

        File::put($directory.'/'.self::MANIFEST, $json);

        return [
            'directory' => $directory,
            'files' => count($manifest),
            'manifest_sha256' => $manifestSha,
            'fetched' => $fetched,
        ];
    }

    /**
     * @return list<string>
     */
    public function paths(): array
    {
        $paths = ['categories/ar.json', 'sub-categories/ar.json'];

        for ($id = 1, $count = (int) config('duas.masnun.dua_count'); $id <= $count; $id++) {
            $paths[] = 'translation/ar/dua_'.$id.'.json';
            $paths[] = 'translation/en/dua_'.$id.'.json';
        }

        return $paths;
    }

    /**
     * @return array<string, string>
     *
     * @throws DuasSourceException
     */
    private function recordedManifest(string $directory): array
    {
        if (! File::isFile($directory.'/'.self::MANIFEST)) {
            return [];
        }

        $decoded = json_decode((string) File::get($directory.'/'.self::MANIFEST), true);

        if (! is_array($decoded)) {
            throw new DuasSourceException('The Masnun manifest is not valid JSON; delete the snapshot directory to rebuild it.');
        }

        return array_map(static fn (mixed $hash): string => (string) $hash, $decoded);
    }

    /**
     * @throws DuasSourceException
     */
    private function assertJson(string $path, string $bytes): void
    {
        try {
            json_decode($bytes, true, 512, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            throw new DuasSourceException('The Masnun file ['.$path.'] is not valid JSON; nothing was written.');
        }
    }

    private function write(string $target, string $bytes): void
    {
        File::ensureDirectoryExists(dirname($target));
        $partial = $target.'.'.bin2hex(random_bytes(4)).'.part';
        File::put($partial, $bytes);
        File::move($partial, $target);
    }

    private function pause(): void
    {
        $gap = (int) config('duas.masnun.gap_ms', 0);

        if ($gap > 0) {
            usleep($gap * 1000);
        }
    }
}
