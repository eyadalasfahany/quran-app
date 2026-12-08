<?php

declare(strict_types=1);

namespace App\Domains\Hadith\Services;

use App\Domains\Content\Enums\ResourceGroup;
use App\Domains\Content\Enums\TextDirection;
use App\Domains\Content\Jobs\BuildContentPackJob;
use App\Domains\Content\Models\ContentSource;
use App\Domains\Content\Models\Resource;
use App\Domains\Content\Packs\PackBuilder;
use App\Domains\Content\Packs\PackBuildException;
use App\Domains\Content\Repositories\Contracts\ResourceRepository;
use App\Domains\Hadith\Exceptions\HadithTextIntegrityException;
use App\Domains\Hadith\Import\Records\CollectionWriteResult;
use App\Domains\Hadith\Import\Records\MappingResult;
use App\Domains\Hadith\Repositories\Contracts\HadithImportRepository;
use Illuminate\Support\Facades\DB;
use Throwable;

/**
 * Writes one mapped collection in one transaction: the resource (version and pins bumped), the rows, and the text-integrity
 * check (ADR 0042, step 6). Shared by the fawazahmed0 importer and the OpenITI importer. Then builds or queues the pack.
 */
final readonly class HadithCollectionWriter
{
    public function __construct(
        private ResourceRepository $resources,
        private HadithImportRepository $repository,
        private HadithTextIntegrityChecker $integrity,
        private PackBuilder $packs,
    ) {}

    /**
     * @param  string  $checksum  The resource checksum: the edition pin (fawazahmed0) or the data file pin (OpenITI).
     */
    public function write(string $slug, ContentSource $content, MappingResult $mapping, string $fingerprint, string $checksum): CollectionWriteResult
    {
        $position = (int) array_search($slug, HadithCollectionSlugs::all(), true) + 1;
        $title = $mapping->plan->collection['title_ar'] ?? null;
        $complete = $mapping->stats->complete;

        try {
            [$resourceId, $versionBefore, $versionAfter, $check] = DB::transaction(function () use ($slug, $content, $mapping, $fingerprint, $title, $position, $checksum, $complete): array {
                $resource = $this->resources->findBySource($content->id, ResourceGroup::HadithCollections, $slug)
                    ?? $this->resources->create([
                        'source_id' => $content->id,
                        'group' => ResourceGroup::HadithCollections,
                        'source_key' => $slug,
                        'name' => is_string($title) ? $title : 'مجموعة '.$this->arabicDigits($position),
                        'name_ar' => is_string($title) ? $title : null,
                        'language_code' => 'ar',
                        'direction' => TextDirection::Rtl,
                        'version' => 0,
                        'changes_floor_version' => 0,
                        'is_active' => $complete,
                    ]);

                $before = $resource->version;
                $resource->version = $before + 1;
                $resource->changes_floor_version = $resource->version;
                $resource->checksum = $checksum;
                $resource->import_fingerprint = $fingerprint;
                $resource->name = is_string($title) ? $title : 'مجموعة '.$this->arabicDigits($position);
                $resource->name_ar = is_string($title) ? $title : null;
                $resource->is_active = $complete;
                $this->resources->save($resource);

                $this->repository->replaceForResource($resource->id, $mapping->plan);
                $check = $this->integrity->checkAgainstPlan($resource->id, $mapping->plan);

                if (! $check->ok()) {
                    throw new HadithTextIntegrityException($slug, $check->storedHashMismatches, $check->sourceMismatches, $check->missing, $check->extra);
                }

                return [$resource->id, $before, $resource->version, $check];
            });
        } catch (HadithTextIntegrityException $exception) {
            return CollectionWriteResult::failed($exception->getMessage());
        } catch (Throwable $exception) {
            return CollectionWriteResult::failed($exception::class);
        }

        return new CollectionWriteResult(null, $resourceId, $versionBefore, $versionAfter, $check);
    }

    /**
     * Builds the pack now, queues it, or neither (ADR 0044). Returns the pack's report fields.
     *
     * @return array<string, bool|int|string|null>
     */
    public function packAfterCommit(int $resourceId, bool $buildPacks, bool $deferPack): array
    {
        if ($buildPacks) {
            $resource = $this->resources->find($resourceId);

            if (! $resource instanceof Resource) {
                return ['built' => false, 'queued' => false, 'error' => 'resource_missing'];
            }

            try {
                $pack = $this->packs->build($resource);
            } catch (PackBuildException $exception) {
                return ['built' => false, 'queued' => false, 'error' => $exception::class];
            }

            return ['built' => true, 'queued' => false, 'version' => $pack->version, 'sha256' => $pack->sha256, 'size_bytes' => $pack->sizeBytes, 'row_count' => $pack->rowCount];
        }

        if ($deferPack) {
            return ['built' => false, 'queued' => false, 'deferred' => true];
        }

        BuildContentPackJob::dispatch($resourceId);

        return ['built' => false, 'queued' => true];
    }

    private function arabicDigits(int $number): string
    {
        return strtr((string) $number, [
            '0' => "\u{0660}", '1' => "\u{0661}", '2' => "\u{0662}", '3' => "\u{0663}", '4' => "\u{0664}",
            '5' => "\u{0665}", '6' => "\u{0666}", '7' => "\u{0667}", '8' => "\u{0668}", '9' => "\u{0669}",
        ]);
    }
}
