<?php

declare(strict_types=1);

namespace App\Domains\Content\Packs;

use App\Domains\Content\Data\ContentPackData;
use App\Domains\Content\Models\ContentPack;
use App\Domains\Content\Models\Resource;
use App\Domains\Content\Repositories\Contracts\ContentPackRepository;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Storage;
use Throwable;

/**
 * The storage steps that every uncompressed (raw SQLite) pack builder shares: the existing-pack check, the stored path, the copy
 * into the local disk, the content_packs row, the removal of a file that was stored but never recorded, and the data object.
 * Used by the SVG mushaf, tajweed overlay and riwayah text builders (ADR 0090, ADR 0121, ADR 0100). Each builder keeps its own
 * build flow and its own failure messages.
 */
final class RawPackStore
{
    public function __construct(private readonly ContentPackRepository $packs) {}

    /**
     * The recorded pack of this resource version when its file is on disk. A row whose file is missing (ephemeral disk after a
     * deploy) is deleted, so the build can record the pack again.
     */
    public function existing(Resource $resource): ?ContentPackData
    {
        $existing = $this->packs->findForVersion($resource->id, $resource->version);

        if ($existing === null) {
            return null;
        }

        if (Storage::disk('local')->exists($existing->path)) {
            return $this->data($existing);
        }

        $existing->delete();

        return null;
    }

    public function path(Resource $resource): string
    {
        return 'packs/'.$resource->id.'/'.$resource->version.'.sqlite';
    }

    /**
     * A private temporary file for the build, unique per call.
     */
    public function tempPath(string $label, Resource $resource): string
    {
        return storage_path('app/tmp/'.$label.'-'.$resource->id.'-'.$resource->version.'-'.bin2hex(random_bytes(8)).'.sqlite');
    }

    /**
     * Stores the finished temporary file at the pack path and records its row. When the row cannot be recorded, the stored file is
     * removed (unless another build recorded the version) and the error is rethrown. The $kind names the pack in the error message.
     *
     * @throws PackBuildException when the file cannot be stored
     * @throws Throwable when the row cannot be recorded (a unique-key race is passed through for the caller to resolve)
     */
    public function publish(
        Resource $resource,
        string $path,
        string $temp,
        string $kind,
        int $rowCount,
        CarbonImmutable $builtAt,
        int $schemaVersion,
        bool $hasWordBoxes,
    ): ContentPackData {
        $this->store($path, $temp, $kind);

        try {
            $pack = $this->record($resource, $path, $temp, $rowCount, $builtAt, $schemaVersion, $hasWordBoxes);
        } catch (Throwable $exception) {
            $this->deleteUnrecorded($path, $resource);

            throw $exception;
        }

        return $this->data($pack);
    }

    private function store(string $path, string $temp, string $kind): void
    {
        $stream = is_file($temp) ? fopen($temp, 'rb') : false;

        if ($stream === false) {
            throw new PackBuildException('Could not read the temporary pack.');
        }

        try {
            $written = Storage::disk('local')->writeStream($path, $stream);
        } catch (Throwable $exception) {
            throw new PackBuildException(sprintf('Could not store the %s pack.', $kind), previous: $exception);
        } finally {
            fclose($stream);
        }

        if ($written !== true) {
            Storage::disk('local')->delete($path);

            throw new PackBuildException(sprintf('Could not store the %s pack.', $kind));
        }
    }

    private function record(
        Resource $resource,
        string $path,
        string $temp,
        int $rowCount,
        CarbonImmutable $builtAt,
        int $schemaVersion,
        bool $hasWordBoxes,
    ): ContentPack {
        return $this->packs->create([
            'resource_id' => $resource->id,
            'version' => $resource->version,
            'path' => $path,
            'size_bytes' => (int) filesize($temp),
            'sha256' => (string) hash_file('sha256', $temp),
            'row_count' => $rowCount,
            'schema_version' => $schemaVersion,
            'built_at' => $builtAt,
            'has_word_boxes' => $hasWordBoxes,
        ]);
    }

    /**
     * The pack another build recorded first, after a unique-key race. When no row exists either, the file this build stored is
     * removed and the build fails.
     *
     * @throws PackBuildException
     */
    public function recordedByOther(Resource $resource, string $path): ContentPackData
    {
        $pack = $this->packs->findForVersion($resource->id, $resource->version);

        if ($pack === null) {
            $this->deleteUnrecorded($path, $resource);

            throw new PackBuildException('Could not record the content pack.');
        }

        return $this->data($pack);
    }

    /**
     * Removes a stored file that no row points to. A recorded version keeps its file.
     */
    private function deleteUnrecorded(string $path, Resource $resource): void
    {
        if ($this->packs->findForVersion($resource->id, $resource->version) !== null) {
            return;
        }

        Storage::disk('local')->delete($path);
    }

    public function data(ContentPack $pack): ContentPackData
    {
        return new ContentPackData(
            resourceId: $pack->resource_id,
            version: $pack->version,
            path: $pack->path,
            sizeBytes: $pack->size_bytes,
            sha256: $pack->sha256,
            rowCount: $pack->row_count,
            schemaVersion: $pack->schema_version,
            builtAt: $pack->built_at,
        );
    }
}
