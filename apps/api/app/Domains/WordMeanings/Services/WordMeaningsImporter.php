<?php

declare(strict_types=1);

namespace App\Domains\WordMeanings\Services;

use App\Domains\Content\Enums\ResourceGroup;
use App\Domains\Content\Enums\TextDirection;
use App\Domains\Content\Jobs\BuildContentPackJob;
use App\Domains\Content\Models\Resource;
use App\Domains\Content\Packs\PackBuilder;
use App\Domains\Content\Repositories\Contracts\ResourceRepository;
use App\Domains\Content\Repositories\Contracts\WordLayoutRepository;
use App\Domains\WordMeanings\Data\ImportReport;
use App\Domains\WordMeanings\Data\WordMeaningsImportIssue;
use App\Domains\WordMeanings\Data\WordMeaningsImportPlan;
use App\Domains\WordMeanings\Repositories\Contracts\WordMeaningsImportRepository;
use App\Support\QuranText\ChapterVerseCounts;
use Illuminate\Support\Facades\DB;

final class WordMeaningsImporter
{
    public function __construct(
        private readonly WordMeaningsCsvParser $parser,
        private readonly WordMeaningsImportFingerprint $fingerprints,
        private readonly ResourceRepository $resources,
        private readonly WordMeaningsImportRepository $wordMeanings,
        private readonly WordLayoutRepository $wordLayouts,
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

        $resolvedPath = is_string($path) && $path !== '' ? $path : $this->configuredPath();

        if (! is_file($resolvedPath)) {
            return new ImportReport(ImportReport::STATUS_NOOP, [
                'message' => 'The word meanings CSV is not committed at the configured path.',
                'dry_run' => $dryRun,
            ]);
        }

        $parsed = $this->parser->parse($resolvedPath, $this->wordCounts());
        $issues = $parsed['issues'];
        $plan = $parsed['plan'];

        if ($this->hasErrors($issues)) {
            return new ImportReport(ImportReport::STATUS_INVALID, [
                'path' => $resolvedPath,
                'dry_run' => $dryRun,
                'issues' => $this->issuePayload($issues),
            ]);
        }

        if (! $plan instanceof WordMeaningsImportPlan) {
            return new ImportReport(ImportReport::STATUS_INVALID, [
                'path' => $resolvedPath,
                'dry_run' => $dryRun,
                'message' => 'Validation failed without a plan.',
            ]);
        }

        $sourceCode = config('word-meanings.source_code');

        if (! is_string($sourceCode) || $sourceCode === '') {
            return new ImportReport(ImportReport::STATUS_INVALID, [
                'message' => 'Word meanings source code is not configured.',
            ]);
        }

        $sourceId = $this->resources->sourceId($sourceCode);

        if ($sourceId === null) {
            return new ImportReport(ImportReport::STATUS_INVALID, [
                'message' => 'Content source ['.$sourceCode.'] is missing.',
            ]);
        }

        $sourceKey = $this->sourceKey();
        $fingerprint = $this->fingerprints->of($plan->sourceSha256, $this->parserVersion(), $sourceKey);
        $existing = $this->resources->findBySource($sourceId, ResourceGroup::WordMeanings, $sourceKey);

        if ($dryRun) {
            return new ImportReport(ImportReport::STATUS_IMPORTED, [
                'path' => $resolvedPath,
                'dry_run' => true,
                'entries' => count($plan->entries),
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
                'entries' => count($plan->entries),
                'source_sha256' => $plan->sourceSha256,
            ]);
        }

        $written = $this->write($plan, $sourceId, $sourceKey, $fingerprint, $existing, $buildPacks, $deferPack);

        return new ImportReport(ImportReport::STATUS_IMPORTED, [
            'path' => $resolvedPath,
            'resource_id' => $written['id'],
            'version_before' => $written['version_before'],
            'version_after' => $written['version_after'],
            'entries' => count($plan->entries),
            'source_sha256' => $plan->sourceSha256,
            'pack' => $written['pack'],
        ]);
    }

    private function configuredPath(): string
    {
        $path = config('word-meanings.csv_path');

        return is_string($path) && $path !== '' ? $path : database_path('data/word-meanings/muyassar-of-ghareeb-al-quran-1.2.0.csv');
    }

    private function sourceKey(): string
    {
        $key = config('word-meanings.source_key');

        return is_string($key) && $key !== '' ? $key : 'muyassar-of-ghareeb-al-quran';
    }

    private function parserVersion(): int
    {
        return (int) config('word-meanings.parser_version', 1);
    }

    /**
     * Words per ayah from the mirrored word layouts of the timing mushaf (the same count the recitation timings use).
     *
     * @return array<int, int> global verse id => words
     */
    private function wordCounts(): array
    {
        return $this->wordLayouts->wordCountsForVerses(
            (int) config('quran.recitation_timings.word_count_mushaf_id'),
            1,
            ChapterVerseCounts::total(),
        );
    }

    /**
     * @return array{id: int, version_before: int, version_after: int, pack: array<string, mixed>}
     */
    private function write(
        WordMeaningsImportPlan $plan,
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
                'group' => ResourceGroup::WordMeanings,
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

            $this->wordMeanings->replaceForResource($resource->id, $plan);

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
     * @param  list<WordMeaningsImportIssue>  $issues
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
     * @param  list<WordMeaningsImportIssue>  $issues
     * @return list<array{severity: string, code: string, path: string}>
     */
    private function issuePayload(array $issues): array
    {
        return array_map(
            static fn (WordMeaningsImportIssue $issue): array => [
                'severity' => $issue->severity,
                'code' => $issue->code,
                'path' => $issue->path,
            ],
            $issues,
        );
    }
}
