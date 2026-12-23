<?php

declare(strict_types=1);

namespace App\Domains\PrayerFiqh\Services;

use App\Domains\Content\Enums\ResourceGroup;
use App\Domains\Content\Enums\TextDirection;
use App\Domains\Content\Jobs\BuildContentPackJob;
use App\Domains\Content\Models\Resource;
use App\Domains\Content\Packs\PackBuilder;
use App\Domains\Content\Repositories\Contracts\ResourceRepository;
use App\Domains\PrayerFiqh\Data\ImportReport;
use App\Domains\PrayerFiqh\Data\PrayerFiqhImportIssue;
use App\Domains\PrayerFiqh\Data\PrayerFiqhImportPlan;
use App\Domains\PrayerFiqh\Repositories\Contracts\PrayerFiqhImportRepository;
use Illuminate\Support\Facades\DB;

final class PrayerFiqhImporter
{
    public function __construct(
        private readonly PrayerFiqhCatalogueParser $parser,
        private readonly PrayerFiqhImportFingerprint $fingerprints,
        private readonly ResourceRepository $resources,
        private readonly PrayerFiqhImportRepository $prayerFiqh,
        private readonly PackBuilder $packs,
    ) {}

    public function run(
        ?string $path,
        bool $dryRun = false,
        bool $buildPacks = false,
        bool $deferPack = false,
    ): ImportReport {
        if ($buildPacks && $deferPack) {
            return new ImportReport(ImportReport::STATUS_INVALID, [
                'message' => 'Choose --build-packs or --defer-pack, not both.',
            ]);
        }

        $resolvedPath = $this->resolvePath($path);

        if ($resolvedPath === null) {
            return new ImportReport(ImportReport::STATUS_NOOP, [
                'message' => 'No catalogue path. Pass a path or commit database/data/prayer-fiqh/catalogue.json.',
                'dry_run' => $dryRun,
            ]);
        }

        $expectedSlug = config('prayer-fiqh.catalogue_slug');
        $expectedSlug = is_string($expectedSlug) && $expectedSlug !== '' ? $expectedSlug : null;

        $parsed = $this->parser->parse($resolvedPath, $expectedSlug);
        $issues = $parsed['issues'];
        $plan = $parsed['plan'];

        if ($this->hasErrors($issues)) {
            return new ImportReport(ImportReport::STATUS_INVALID, [
                'path' => $resolvedPath,
                'dry_run' => $dryRun,
                'issues' => $this->issuePayload($issues),
            ]);
        }

        if (! $plan instanceof PrayerFiqhImportPlan) {
            return new ImportReport(ImportReport::STATUS_INVALID, [
                'path' => $resolvedPath,
                'dry_run' => $dryRun,
                'message' => 'Validation failed without a plan.',
            ]);
        }

        $sourceCode = config('prayer-fiqh.source_code');

        if (! is_string($sourceCode) || $sourceCode === '') {
            return new ImportReport(ImportReport::STATUS_INVALID, [
                'message' => 'Prayer fiqh source code is not configured.',
            ]);
        }

        $sourceId = $this->resources->sourceId($sourceCode);

        if ($sourceId === null) {
            return new ImportReport(ImportReport::STATUS_INVALID, [
                'message' => 'Content source ['.$sourceCode.'] is missing.',
            ]);
        }

        $fingerprint = $this->fingerprints->of($plan->sourceSha256, $plan);
        $sourceKey = $plan->catalogueSlug;
        $existing = $this->resources->findBySource($sourceId, ResourceGroup::PrayerFiqh, $sourceKey);

        if ($dryRun) {
            return new ImportReport(ImportReport::STATUS_IMPORTED, [
                'path' => $resolvedPath,
                'dry_run' => true,
                'topics' => count($plan->topics),
                'items' => count($plan->items),
                'references' => count($plan->references),
                'source_sha256' => $plan->sourceSha256,
                'fingerprint' => $fingerprint,
                'would_bump' => ! ($existing instanceof Resource && $existing->import_fingerprint !== null && hash_equals($existing->import_fingerprint, $fingerprint)),
            ]);
        }

        if ($existing instanceof Resource && $existing->import_fingerprint !== null && hash_equals($existing->import_fingerprint, $fingerprint)) {
            return new ImportReport(ImportReport::STATUS_UNCHANGED, [
                'path' => $resolvedPath,
                'resource_id' => $existing->id,
                'version' => $existing->version,
                'topics' => count($plan->topics),
                'items' => count($plan->items),
                'references' => count($plan->references),
                'source_sha256' => $plan->sourceSha256,
            ]);
        }

        $written = $this->write($plan, $sourceId, $sourceKey, $fingerprint, $existing, $buildPacks, $deferPack);

        return new ImportReport(ImportReport::STATUS_IMPORTED, [
            'path' => $resolvedPath,
            'resource_id' => $written['id'],
            'version_before' => $written['version_before'],
            'version_after' => $written['version_after'],
            'topics' => count($plan->topics),
            'items' => count($plan->items),
            'references' => count($plan->references),
            'source_sha256' => $plan->sourceSha256,
            'pack' => $written['pack'],
        ]);
    }

    private function resolvePath(?string $path): ?string
    {
        if (is_string($path) && $path !== '') {
            return $path;
        }

        $default = database_path('data/prayer-fiqh/catalogue.json');

        return is_file($default) ? $default : null;
    }

    /**
     * @return array{id: int, version_before: int, version_after: int, pack: array<string, mixed>}
     */
    private function write(
        PrayerFiqhImportPlan $plan,
        int $sourceId,
        string $sourceKey,
        string $fingerprint,
        ?Resource $existing,
        bool $buildPacks,
        bool $deferPack,
    ): array {
        return DB::transaction(function () use ($plan, $sourceId, $sourceKey, $fingerprint, $existing, $buildPacks, $deferPack): array {
            $resource = $existing ?? $this->resources->create([
                'source_id' => $sourceId,
                'group' => ResourceGroup::PrayerFiqh,
                'source_key' => $sourceKey,
                'name' => $sourceKey,
                'language_code' => 'ar',
                'direction' => TextDirection::Rtl,
                'version' => 0,
                'changes_floor_version' => 0,
                'is_active' => true,
            ]);

            $before = $resource->version;
            $resource->version = $before + 1;
            $resource->changes_floor_version = $resource->version;
            $resource->import_fingerprint = $fingerprint;
            $resource->is_active = true;
            $this->resources->save($resource);

            $this->prayerFiqh->replaceForResource($resource->id, $plan);

            $pack = ['built' => false, 'queued' => false, 'reason' => null];

            if ($buildPacks) {
                $this->packs->build($resource);
                $pack = ['built' => true, 'queued' => false, 'reason' => null];
            } elseif (! $deferPack) {
                BuildContentPackJob::dispatch($resource->id);
                $pack = ['built' => false, 'queued' => true, 'reason' => null];
            } else {
                $pack['reason'] = 'deferred';
            }

            return [
                'id' => $resource->id,
                'version_before' => $before,
                'version_after' => $resource->version,
                'pack' => $pack,
            ];
        });
    }

    /**
     * @param  list<PrayerFiqhImportIssue>  $issues
     */
    private function hasErrors(array $issues): bool
    {
        foreach ($issues as $issue) {
            if ($issue->isError()) {
                return true;
            }
        }

        return false;
    }

    /**
     * @param  list<PrayerFiqhImportIssue>  $issues
     * @return list<array{severity: string, code: string, path: string}>
     */
    private function issuePayload(array $issues): array
    {
        return array_map(
            static fn (PrayerFiqhImportIssue $issue): array => [
                'severity' => $issue->severity,
                'code' => $issue->code,
                'path' => $issue->path,
            ],
            $issues,
        );
    }
}
