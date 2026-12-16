<?php

declare(strict_types=1);

namespace App\Domains\Mushaf\Services;

use App\Domains\Content\Enums\ResourceGroup;
use App\Domains\Content\Enums\TextDirection;
use App\Domains\Content\Models\Resource;
use App\Domains\Content\Packs\PackBuildException;
use App\Domains\Content\Repositories\Contracts\ContentPackRepository;
use App\Domains\Content\Repositories\Contracts\ResourceRepository;
use App\Domains\Content\Services\ResourceVersionService;
use App\Domains\Mushaf\Exceptions\SvgMushafException;
use App\Domains\Mushaf\Packs\SvgMushafPackBuilder;
use App\Domains\Mushaf\Packs\SvgMushafTajweedPackBuilder;
use App\Domains\Mushaf\Records\TajweedOverlayMap;
use Illuminate\Support\Facades\DB;

/**
 * Publishes the tajweed overlay of one riwayah as its own content resource (ADR 0121 Part B). Like SvgMushafPublisher, an unchanged
 * fingerprint (map digest, letters version, page format) does not bump the version, and the fingerprint is saved only after the
 * pack is built.
 */
final class SvgMushafTajweedPublisher
{
    private const string SOURCE_CODE = 'quran_ws';

    public function __construct(
        private readonly ResourceRepository $resources,
        private readonly ResourceVersionService $versions,
        private readonly SvgMushafTajweedPackBuilder $builder,
        private readonly ContentPackRepository $packs,
    ) {}

    /**
     * @throws SvgMushafException
     * @throws PackBuildException
     */
    public function publish(string $key, bool $withPending): Resource
    {
        if ($withPending && app()->environment('production')) {
            throw new SvgMushafException('--with-pending is for local and test use and is refused in production.');
        }

        $edition = config('mushaf.tajweed.'.$key);

        if (! is_array($edition)) {
            throw new SvgMushafException('The mushaf ['.$key.'] has no tajweed overlay in config.');
        }

        $map = TajweedOverlayMap::fromFile($this->builder->mapPath($key));

        if ($map->status !== TajweedOverlayMap::STATUS_APPROVED && ! $withPending) {
            throw new SvgMushafException('The tajweed map for ['.$key.'] is pending review and is not published. Only the developer approves it; pass --with-pending to build it locally.');
        }

        $sourceId = $this->resources->sourceId(self::SOURCE_CODE);

        if ($sourceId === null) {
            throw new SvgMushafException('The content source ['.self::SOURCE_CODE.'] is missing. Run the migrations.');
        }

        $resource = $this->resources->findBySource($sourceId, ResourceGroup::SvgMushafTajweed, $key)
            ?? $this->resources->create([
                'source_id' => $sourceId,
                'group' => ResourceGroup::SvgMushafTajweed,
                'source_key' => $key,
                'name' => (string) $edition['name'],
                'name_ar' => (string) $edition['name_ar'],
                'language_code' => 'ar',
                'direction' => TextDirection::Rtl,
                'version' => 0,
                'changes_floor_version' => 0,
                'is_active' => true,
            ]);

        $fingerprint = hash('sha256', json_encode([$map->digest, $map->lettersVersion, SvgMushafPackBuilder::FORMAT], JSON_THROW_ON_ERROR));

        if ($resource->import_fingerprint !== null && hash_equals($resource->import_fingerprint, $fingerprint)) {
            return $resource;
        }

        DB::transaction(fn () => $this->versions->bumpWithFloor($resource));

        $this->builder->build($resource, $withPending);

        $resource->import_fingerprint = $fingerprint;
        $this->resources->save($resource);

        return $resource;
    }

    /**
     * The size of the pack of a published version, or null when none is recorded.
     */
    public function packSizeBytes(Resource $resource): ?int
    {
        return $this->packs->findForVersion($resource->id, $resource->version)?->size_bytes;
    }
}
