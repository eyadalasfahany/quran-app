<?php

declare(strict_types=1);

namespace App\Domains\Mushaf\Packs;

use App\Domains\Content\Data\ContentPackData;
use App\Domains\Content\Enums\ResourceGroup;
use App\Domains\Content\Models\ContentPack;
use App\Domains\Content\Models\Resource;
use App\Domains\Content\Packs\PackBuildException;
use App\Domains\Content\Packs\PackSchema;
use App\Domains\Content\Repositories\Contracts\ContentPackRepository;
use App\Domains\Mushaf\Packs\Tqp\TqpPageBlob;
use App\Domains\Mushaf\Packs\Tqp\TqpSubpaths;
use App\Domains\Mushaf\Records\TajweedOverlayMap;
use App\Domains\Mushaf\Sources\TajweedLetterPageDownloader;
use Carbon\CarbonImmutable;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\Storage;
use Throwable;

/**
 * Builds the tajweed overlay pack of one SVG mushaf (ADR 0121 Part B). Each page holds the overlay SVG (the chosen letter pieces
 * only) encoded as TQP1, and runs that say which subpaths are drawn in which colour and word. Refused while the map is pending
 * review, unless the local-only flag allows it.
 */
final class SvgMushafTajweedPackBuilder
{
    public function __construct(
        private readonly TajweedLetterPageDownloader $downloader,
        private readonly ContentPackRepository $packs,
    ) {}

    /**
     * @param  bool  $allowPending  the local-only flag of `mushaf:publish-tajweed --with-pending`: builds from a map pending review
     */
    public function build(Resource $resource, bool $allowPending = false): ContentPackData
    {
        $existing = $this->packs->findForVersion($resource->id, $resource->version);

        if ($existing !== null) {
            if (Storage::disk('local')->exists($existing->path)) {
                return $this->data($existing);
            }

            // DB row without a file (ephemeral disk after deploy). Drop the row so build can record again.
            $existing->delete();
        }

        $map = TajweedOverlayMap::fromFile($this->mapPath((string) $resource->source_key));

        if ($map->status !== TajweedOverlayMap::STATUS_APPROVED && ! $allowPending) {
            throw new PackBuildException('The tajweed map is pending review. The pack is not built.');
        }

        $pageCount = (int) config('mushaf.pages');

        if (array_keys($map->pages) !== range(1, $pageCount)) {
            throw new PackBuildException(sprintf('The tajweed map must list pages 1 to %d.', $pageCount));
        }

        $temp = storage_path('app/tmp/svg-mushaf-tajweed-'.$resource->id.'-'.$resource->version.'-'.bin2hex(random_bytes(8)).'.sqlite');
        $path = 'packs/'.$resource->id.'/'.$resource->version.'.sqlite';
        $writer = null;
        $stored = false;

        try {
            $builtAt = CarbonImmutable::now('UTC');
            $writer = TajweedPackWriter::create($temp);
            $rowCount = $this->write($writer, $resource, $map, $pageCount, $builtAt);
            $writer->close();
            $writer = null;

            $this->store($path, $temp);
            $stored = true;

            $pack = $this->record($resource, $path, $temp, $rowCount, $builtAt);

            return $this->data($pack);
        } catch (UniqueConstraintViolationException) {
            $pack = $this->packs->findForVersion($resource->id, $resource->version);

            if ($pack === null) {
                $this->deleteUnrecorded($path, $resource);

                throw new PackBuildException('Could not record the content pack.');
            }

            return $this->data($pack);
        } catch (PackBuildException $exception) {
            if ($stored) {
                $this->deleteUnrecorded($path, $resource);
            }

            throw $exception;
        } catch (Throwable $exception) {
            if ($stored) {
                $this->deleteUnrecorded($path, $resource);
            }

            throw new PackBuildException('Could not build the tajweed pack.', previous: $exception);
        } finally {
            $writer?->close();

            if (is_file($temp)) {
                unlink($temp);
            }
        }
    }

    /**
     * The path of an edition's tajweed map, from config (`mushaf.tajweed`), relative to resources/svg-mushaf/.
     *
     * @throws PackBuildException when the edition has no tajweed overlay
     */
    public function mapPath(string $key): string
    {
        $map = config('mushaf.tajweed.'.$key.'.map');

        if (! is_string($map) || $map === '') {
            throw new PackBuildException('The mushaf ['.$key.'] has no tajweed overlay.');
        }

        return resource_path('svg-mushaf/'.$map);
    }

    /**
     * @return int<0, max> the rows written
     */
    private function write(TajweedPackWriter $writer, Resource $resource, TajweedOverlayMap $map, int $pageCount, CarbonImmutable $builtAt): int
    {
        $writer->begin();
        $writer->createSchema();
        $writer->writeMeta([
            'pack_schema_version' => (string) PackSchema::SVG_MUSHAF_TAJWEED_VERSION,
            'resource_id' => (string) $resource->id,
            'group' => ResourceGroup::SvgMushafTajweed->value,
            'version' => (string) $resource->version,
            'built_at' => $builtAt->toIso8601ZuluString('millisecond'),
            'mushaf_key' => (string) $resource->source_key,
            'page_count' => (string) $pageCount,
            'page_format' => SvgMushafPackBuilder::FORMAT,
            'letters_version' => $map->lettersVersion,
            'map_digest' => $map->digest,
            'colours' => json_encode($map->colours, JSON_THROW_ON_ERROR),
        ]);

        $rowCount = 0;

        for ($page = 1; $page <= $pageCount; $page++) {
            $svg = $this->downloader->bytes($map, $page);
            $overlay = (new TajweedOverlaySvg)->build($svg, $map->pieces($page));

            $this->assertSubpaths($overlay['svg'], $page, $overlay['pieces']);

            $encoded = TqpPageBlob::build($overlay['svg']);
            $writer->insertPage($page, $encoded['blob'], $encoded['origin_x'], $encoded['origin_y']);
            $rowCount++;

            foreach ($this->runs($page, $overlay['pieces']) as $run) {
                $writer->insertRun($run);
                $rowCount++;
            }
        }

        $writer->commit();

        return $rowCount;
    }

    /**
     * The overlay's subpaths must number like the encoded page: one content contour per subpath, in order, and no moveto-only
     * subpath. A drift throws, so a run never points at the wrong contour.
     *
     * @param  list<array{colour: int, surah: int, ayah: int, position: int, subpaths: int}>  $pieces
     *
     * @throws PackBuildException
     */
    private function assertSubpaths(string $overlaySvg, int $page, array $pieces): void
    {
        $total = 0;

        foreach ($pieces as $piece) {
            $total += $piece['subpaths'];
        }

        $numbering = (new TqpSubpaths)->map($overlaySvg, $page);

        if ($numbering['subpaths'] !== $total || count($numbering['content']) !== $total) {
            throw new PackBuildException(sprintf('Page %d: the tajweed overlay subpaths do not match its pieces.', $page));
        }

        foreach ($numbering['content'] as $contour => $subpath) {
            if ($subpath !== $contour) {
                throw new PackBuildException(sprintf('Page %d: the tajweed overlay contour %d is not subpath %d.', $page, $contour, $contour));
            }
        }
    }

    /**
     * Consecutive pieces with the same colour and word merge into one run. A run's `first` is the subpath it starts at.
     *
     * @param  list<array{colour: int, surah: int, ayah: int, position: int, subpaths: int}>  $pieces
     * @return list<array{page: int, first: int, count: int, colour: int, surah: int, ayah: int, position: int}>
     */
    private function runs(int $page, array $pieces): array
    {
        $runs = [];
        $first = 0;

        foreach ($pieces as $piece) {
            if ($piece['subpaths'] === 0) {
                continue;
            }

            $last = $runs === [] ? null : $runs[array_key_last($runs)];

            if ($last !== null && $last['colour'] === $piece['colour'] && $last['surah'] === $piece['surah']
                && $last['ayah'] === $piece['ayah'] && $last['position'] === $piece['position']) {
                $runs[array_key_last($runs)]['count'] += $piece['subpaths'];
            } else {
                $runs[] = [
                    'page' => $page,
                    'first' => $first,
                    'count' => $piece['subpaths'],
                    'colour' => $piece['colour'],
                    'surah' => $piece['surah'],
                    'ayah' => $piece['ayah'],
                    'position' => $piece['position'],
                ];
            }

            $first += $piece['subpaths'];
        }

        return $runs;
    }

    private function store(string $path, string $temp): void
    {
        $stream = fopen($temp, 'rb');

        if ($stream === false) {
            throw new PackBuildException('Could not read the temporary pack.');
        }

        try {
            $written = Storage::disk('local')->writeStream($path, $stream);
        } catch (Throwable $exception) {
            throw new PackBuildException('Could not store the tajweed pack.', previous: $exception);
        } finally {
            fclose($stream);
        }

        if ($written !== true) {
            Storage::disk('local')->delete($path);

            throw new PackBuildException('Could not store the tajweed pack.');
        }
    }

    private function record(Resource $resource, string $path, string $temp, int $rowCount, CarbonImmutable $builtAt): ContentPack
    {
        return $this->packs->create([
            'resource_id' => $resource->id,
            'version' => $resource->version,
            'path' => $path,
            'size_bytes' => (int) filesize($temp),
            'sha256' => (string) hash_file('sha256', $temp),
            'row_count' => $rowCount,
            'schema_version' => PackSchema::SVG_MUSHAF_TAJWEED_VERSION,
            'built_at' => $builtAt,
            'has_word_boxes' => false,
        ]);
    }

    private function deleteUnrecorded(string $path, Resource $resource): void
    {
        if ($this->packs->findForVersion($resource->id, $resource->version) !== null) {
            return;
        }

        Storage::disk('local')->delete($path);
    }

    private function data(ContentPack $pack): ContentPackData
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
