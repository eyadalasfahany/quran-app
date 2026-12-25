<?php

declare(strict_types=1);

namespace App\Domains\Duas\Services;

use App\Domains\Azkar\Data\ImportIssue;
use App\Domains\Azkar\Data\ImportIssue as AzkarImportIssue;
use App\Domains\Azkar\Data\ImportReport;
use App\Domains\Azkar\Exceptions\SnapshotException;
use App\Domains\Azkar\Services\QuranSpanMatcher;
use App\Domains\Azkar\Sources\HadeethEncSnapshot;
use App\Domains\Content\Enums\ResourceGroup;
use App\Domains\Content\Enums\TextDirection;
use App\Domains\Content\Jobs\BuildContentPackJob;
use App\Domains\Content\Models\Resource;
use App\Domains\Content\Packs\PackBuilder;
use App\Domains\Content\Repositories\Contracts\ResourceRepository;
use App\Domains\Duas\AllowList\AllowList;
use App\Domains\Duas\AllowList\AllowListIssue;
use App\Domains\Duas\AllowList\AllowListLoader;
use App\Domains\Duas\AllowList\AllowListValidator;
use App\Domains\Duas\Data\DuasImportPlan;
use App\Domains\Duas\Data\DuasImportStats;
use App\Domains\Duas\Enums\AllowListGroup;
use App\Domains\Duas\Exceptions\DuasAllowListException;
use App\Domains\Duas\Repositories\Contracts\DuasImportRepository;
use App\Domains\Duas\Sources\HadithDuaReader;
use App\Domains\Duas\Sources\MasnunSnapshotReader;
use App\Domains\Duas\Sources\SunnahHisnReader;
use App\Support\QuranText\SearchTextNormalizer;
use App\Support\Storage\SourceCache;
use Carbon\CarbonImmutable;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * Imports Duas content from the reviewed Quran map and an optional pinned HadeethEnc snapshot (ADR 0044-duas §6).
 */
final class DuasImporter
{
    private const string LOCK_KEY = 'duas:import';

    private const string RESOURCE_KEY = 'ar-duas';

    public function __construct(
        private readonly DuasImportPlanner $planner,
        private readonly DuasImportFingerprint $fingerprints,
        private readonly ResourceRepository $resources,
        private readonly DuasImportRepository $duas,
        private readonly PackBuilder $packs,
        private readonly HadeethEncSnapshot $hadeethSnapshot,
        private readonly HadeethEncDuasGroupBuilder $hadithGroups,
        private readonly AllowListLoader $allowListLoader,
        private readonly AllowListValidator $allowListValidator,
        private readonly DuasAllowListPlanner $allowListPlanner,
        private readonly DuasSourcePins $pins,
        private readonly MasnunSnapshotReader $masnun,
        private readonly SunnahHisnReader $hisn,
        private readonly HadithDuaReader $hadith,
    ) {}

    /**
     * @throws \LogicException
     * @throws LockTimeoutException
     */
    public function run(
        bool $dryRun = false,
        bool $buildPacks = false,
        bool $deferPack = false,
        bool $useLock = true,
    ): ImportReport {
        if ($buildPacks && $deferPack) {
            throw new \LogicException('Choose --build-packs or --defer-pack, not both.');
        }

        $lock = $useLock ? Cache::lock(self::LOCK_KEY, 3600) : null;

        if ($lock !== null && ! $lock->get()) {
            throw new LockTimeoutException('Another Duas import is already running.');
        }

        try {
            return $this->execute($dryRun, $buildPacks, $deferPack);
        } finally {
            $lock?->release();
        }
    }

    private function execute(bool $dryRun, bool $buildPacks, bool $deferPack): ImportReport
    {
        if (config('duas.allow_list.enabled') === true) {
            return $this->executeAllowList($dryRun, $buildPacks, $deferPack);
        }

        $now = CarbonImmutable::now('UTC');
        $issues = [];
        $hadithRecords = [];
        $hadithGroupRows = [];
        $hadithPrimaryGroup = [];
        $snapshotManifestSha = '';
        $hadithSkipReason = null;

        $snapshotDir = $this->snapshotDirectory();

        if ($snapshotDir !== null) {
            try {
                $hadithRecords = $this->hadeethSnapshot->load($snapshotDir, 'duas.hadeethenc');
                $manifest = json_decode((string) file_get_contents($snapshotDir.DIRECTORY_SEPARATOR.'manifest.json'), true, 512, JSON_THROW_ON_ERROR);
                $snapshotManifestSha = is_array($manifest) && is_string($manifest['sha256'] ?? null) ? $manifest['sha256'] : '';

                if ($hadithRecords !== []) {
                    $built = $this->hadithGroups->build($snapshotDir);
                    $hadithGroupRows = $built['groups'];
                    $hadithPrimaryGroup = $built['hadithPrimaryGroup'];
                }
            } catch (SnapshotException $exception) {
                $issues[] = new ImportIssue(ImportIssue::ERROR, 'snapshot_invalid', 'hadeethenc');
                $hadithSkipReason = $exception->getMessage();
            }
        } else {
            $hadithSkipReason = 'no_snapshot_configured';
        }

        $quranMap = config('duas_quran_map', []);

        if (! is_array($quranMap)) {
            $quranMap = [];
        }

        $hisnLinks = $this->optionalConfigArray('duas_hadeethenc_links');
        $collectionRefs = $this->optionalConfigArray('duas_collection_refs');
        $collectionBooks = config('duas.collection_books', []);

        if (! is_array($collectionBooks)) {
            $collectionBooks = [];
        }

        // ADR 0092 decision 10: reviewed Duas topics (config/duas_topics.php) become dua_topic_links rows.
        $topicConfig = config('duas_topics', []);

        if (! is_array($topicConfig)) {
            $topicConfig = [];
        }

        $sourceId = $this->resources->sourceId('hadeethenc');

        if ($sourceId === null) {
            $issues[] = new ImportIssue(ImportIssue::ERROR, 'source_missing', 'hadeethenc');
        }

        $hadeethSourceVersion = (string) config('duas.hadeethenc.snapshot_date', '');

        $planned = $this->planner->plan(
            quranMap: $quranMap,
            hisnLinks: $hisnLinks,
            collectionRefs: $collectionRefs,
            collectionBooks: $collectionBooks,
            hadithRecords: $hadithRecords,
            importedAt: $now,
            hadeethSourceId: $sourceId ?? 0,
            hadeethSourceVersion: $hadeethSourceVersion,
            hadithGroups: $hadithGroupRows,
            hadithPrimaryGroup: $hadithPrimaryGroup,
            topicConfig: $topicConfig,
            knownTopicIds: array_map(strval(...), array_keys(config('azkar_topics.topics', []))),
        );

        $plan = $planned['plan'];
        $issues = [...$issues, ...$planned['issues']];

        $hasErrors = $this->hasErrors($issues);
        $status = $hasErrors ? ImportReport::STATUS_INVALID : ImportReport::STATUS_VALID;
        $fingerprint = $this->fingerprints->of($plan, $snapshotManifestSha);

        $existing = $sourceId === null ? null : $this->resources->findBySource($sourceId, ResourceGroup::Duas, self::RESOURCE_KEY);

        $resource = [
            'group' => ResourceGroup::Duas->value,
            'source_key' => self::RESOURCE_KEY,
            'version_before' => $existing instanceof Resource ? $existing->version : 0,
            'version_after' => null,
            'fingerprint' => $fingerprint,
        ];

        if (! $dryRun && ! $hasErrors && $sourceId !== null) {
            if ($existing instanceof Resource && $existing->import_fingerprint !== null && hash_equals($existing->import_fingerprint, $fingerprint)) {
                $status = ImportReport::STATUS_UNCHANGED;
                $resource['id'] = $existing->id;
                $resource['version_after'] = $existing->version;
                $resource['pack'] = ['built' => false, 'queued' => false, 'reason' => 'unchanged'];
            } else {
                $resource = [...$resource, ...$this->write($plan, $sourceId, $fingerprint, $buildPacks, $deferPack)];
                $status = ImportReport::STATUS_IMPORTED;
            }
        }

        return new ImportReport(
            generatedAt: $now->toIso8601String(),
            dryRun: $dryRun,
            status: $status,
            source: [
                'quran_map_keys' => count($quranMap),
                'hadith_snapshot' => $snapshotDir,
                'hadith_skip_reason' => $hadithSkipReason,
            ],
            content: [
                'quran_accepted' => $plan->stats->quranAccepted,
                'quran_skipped' => $plan->stats->quranSkipped,
                'quran_blocked' => $plan->stats->quranBlocked,
                'hadith_accepted' => $plan->stats->hadithAccepted,
                'links_accepted' => $plan->stats->linksAccepted,
                'refs_accepted' => $plan->stats->refsAccepted,
                'books_accepted' => $plan->stats->booksAccepted,
                'items_total' => count($plan->items),
            ],
            sourced: [],
            gated: ['hadith' => ['records' => count($hadithRecords), 'skip_reason' => $hadithSkipReason]],
            changedUpstreamTexts: ['count' => 0, 'keys' => []],
            resource: $resource,
            issues: array_map(
                static fn (ImportIssue $issue): array => [
                    'severity' => $issue->severity,
                    'code' => $issue->code,
                    'path' => $issue->path,
                    'entry' => $issue->entryKey,
                ],
                $issues,
            ),
        );
    }

    /**
     * @return array<string, mixed>
     */
    /**
     * The allow-list path (ADR 0105, step 7): only kept items, validated first. Nothing is written when any error exists or a
     * source row is missing.
     */
    private function executeAllowList(bool $dryRun, bool $buildPacks, bool $deferPack): ImportReport
    {
        $now = CarbonImmutable::now('UTC');
        $issues = [];

        try {
            $list = $this->allowListLoader->load();
        } catch (DuasAllowListException) {
            return $this->allowListReport($now, $dryRun, ImportReport::STATUS_INVALID, null, [new AzkarImportIssue(AzkarImportIssue::ERROR, 'allow_list_unreadable', 'duas.allow_list.path')], null, null, null, 0, null);
        }

        $issues = [...$issues, ...$this->pins->check()];
        $validation = $this->allowListValidator->validate($list);

        foreach ($validation->issues as $issue) {
            $issues[] = $this->fromAllowListIssue($issue);
        }

        $sourceIds = [];
        $sourceCodes = ['masnun-dua' => AllowListGroup::Masnun, 'sunnahcom' => AllowListGroup::Hisn, 'hadeethenc' => AllowListGroup::HadeethEnc, 'fawazahmed0' => AllowListGroup::Hadith];
        $sourcesMissing = false;

        foreach ($sourceCodes as $code => $group) {
            $sourceIds[$code] = $this->resources->sourceId($code);

            if ($sourceIds[$code] === null && $this->hasKeep($list, $group)) {
                $issues[] = new AzkarImportIssue(AzkarImportIssue::ERROR, 'source_missing', $code);
                $sourcesMissing = true;
            }
        }

        $snapshotDir = $this->snapshotDirectory();
        $hadithRecords = [];
        $hadithGroupRows = [];
        $hadithPrimaryGroup = [];
        $snapshotManifestSha = '';
        $hadithSkipReason = $snapshotDir === null ? 'no_snapshot_configured' : null;

        if ($snapshotDir !== null) {
            try {
                $hadithRecords = $this->hadeethSnapshot->load($snapshotDir, 'duas.hadeethenc');
                $manifest = json_decode((string) file_get_contents($snapshotDir.DIRECTORY_SEPARATOR.'manifest.json'), true, 512, JSON_THROW_ON_ERROR);
                $snapshotManifestSha = is_array($manifest) && is_string($manifest['sha256'] ?? null) ? $manifest['sha256'] : '';
                $built = $this->hadithGroups->build($snapshotDir);
                $hadithGroupRows = $built['groups'];
                $hadithPrimaryGroup = $built['hadithPrimaryGroup'];
            } catch (SnapshotException) {
                $issues[] = new AzkarImportIssue(AzkarImportIssue::ERROR, 'snapshot_invalid', 'hadeethenc');
                $hadithRecords = [];
                $hadithPrimaryGroup = [];
                $hadithGroupRows = [];
                $hadithSkipReason = 'snapshot_invalid';
            }
        }

        $quranMap = config('duas_quran_map', []);
        $topicConfig = config('duas_topics', []);
        $planned = $this->allowListPlanner->plan(
            list: $list,
            validation: $validation,
            masnun: $this->masnun,
            hisn: $this->hisn,
            hadith: $this->hadith,
            hadeethRecords: $hadithRecords,
            hadeethGroups: $hadithGroupRows,
            hadeethPrimaryGroup: $hadithPrimaryGroup,
            masnunSourceId: $sourceIds['masnun-dua'] ?? 0,
            hisnSourceId: $sourceIds['sunnahcom'] ?? 0,
            hadithSourceId: $sourceIds['fawazahmed0'] ?? 0,
            hadeethSourceId: $sourceIds['hadeethenc'] ?? 0,
            hadeethSourceVersion: (string) config('duas.hadeethenc.snapshot_date', ''),
            quranMap: is_array($quranMap) ? $quranMap : [],
            topicConfig: is_array($topicConfig) ? $topicConfig : [],
            knownTopicIds: array_map(strval(...), array_keys(config('azkar_topics.topics', []))),
            collectionBooks: is_array(config('duas.collection_books')) ? config('duas.collection_books') : [],
            importedAt: $now,
            matcher: $this->quranMatcher(),
        );

        $plan = $planned['plan'];
        $issues = [...$issues, ...$planned['issues']];
        $hasErrors = $this->hasErrors($issues);
        $status = $hasErrors ? ImportReport::STATUS_INVALID : ImportReport::STATUS_VALID;
        $fingerprint = $this->fingerprints->of($plan, $snapshotManifestSha, $list->sha256);
        $sourceId = $sourceIds['hadeethenc'] ?? null;
        $existing = $sourceId === null ? null : $this->resources->findBySource($sourceId, ResourceGroup::Duas, self::RESOURCE_KEY);
        $resource = [
            'group' => ResourceGroup::Duas->value,
            'source_key' => self::RESOURCE_KEY,
            'version_before' => $existing instanceof Resource ? $existing->version : 0,
            'version_after' => null,
            'fingerprint' => $fingerprint,
        ];

        if (! $dryRun && ! $hasErrors && ! $sourcesMissing && $sourceIds['hadeethenc'] !== null && $sourceIds['masnun-dua'] !== null && $sourceIds['sunnahcom'] !== null) {
            if ($existing instanceof Resource && $existing->import_fingerprint !== null && hash_equals($existing->import_fingerprint, $fingerprint)) {
                $status = ImportReport::STATUS_UNCHANGED;
                $resource['id'] = $existing->id;
                $resource['version_after'] = $existing->version;
                $resource['pack'] = ['built' => false, 'queued' => false, 'reason' => 'unchanged'];
            } else {
                $resource = [...$resource, ...$this->write($plan, $sourceId, $fingerprint, $buildPacks, $deferPack)];
                $status = ImportReport::STATUS_IMPORTED;
            }
        }

        return $this->allowListReport($now, $dryRun, $status, $list->sha256, $issues, $plan, $snapshotDir, $hadithSkipReason, count($hadithRecords), $resource);
    }

    /**
     * @param  list<AzkarImportIssue>  $issues
     * @param  array<string, mixed>|null  $resource
     */
    private function allowListReport(CarbonImmutable $now, bool $dryRun, string $status, ?string $listSha, array $issues, ?DuasImportPlan $plan, ?string $snapshotDir, ?string $hadithSkipReason, int $records, ?array $resource): ImportReport
    {
        $stats = $plan === null ? new DuasImportStats : $plan->stats;
        $origins = $plan === null ? [] : array_count_values(array_column($plan->sourcedTexts, 'origin'));

        return new ImportReport(
            generatedAt: $now->toIso8601String(),
            dryRun: $dryRun,
            status: $status,
            source: [
                'allow_list_sha256' => $listSha,
                'hadith_snapshot' => $snapshotDir,
                'hadith_skip_reason' => $hadithSkipReason,
            ],
            content: [
                'quran_accepted' => $stats->quranAccepted,
                'quran_skipped' => 0,
                'quran_blocked' => 0,
                'hadith_accepted' => $stats->hadithAccepted,
                'sourced_accepted' => $stats->sourcedAccepted,
                'links_accepted' => 0,
                'refs_accepted' => $stats->refsAccepted,
                'books_accepted' => $stats->booksAccepted,
                'aliases_accepted' => $stats->aliasesAccepted,
                'stale_skipped' => $stats->skippedStale,
                'skipped_other' => $stats->skippedOther,
                'items_total' => $plan === null ? 0 : count($plan->items),
                'english_accepted' => $plan === null ? 0 : count(array_filter($plan->sourcedTexts, static fn (array $row): bool => $row['text_en'] !== null)),
                'instruction_accepted' => $plan === null ? 0 : count(array_filter($plan->sourcedTexts, static fn (array $row): bool => $row['instruction_ar'] !== null)),
                'reference_cut' => $plan === null ? 0 : count(array_filter($plan->sourcedTexts, static fn (array $row): bool => $row['reference_raw'] !== null && $row['reference'] !== $row['reference_raw'])),
                'segments_accepted' => $plan === null ? 0 : count($plan->sourcedSegments),
                'grade_not_removed' => count(array_filter($issues, static fn (AzkarImportIssue $issue): bool => $issue->code === 'grade_not_removed')),
            ],
            sourced: [
                'masnun' => $origins['masnun'] ?? 0,
                'sunnah_hisn' => $origins['sunnah_hisn'] ?? 0,
                'hadith' => $origins['hadith'] ?? 0,
                'hadeethenc' => $origins['hadeethenc'] ?? 0,
                'render_as_quran' => $plan === null ? 0 : count(array_filter($plan->items, static fn (array $item): bool => $item['kind'] === 'quran' && $item['source_id'] !== null)),
            ],
            gated: ['hadith' => ['records' => $records, 'skip_reason' => $hadithSkipReason]],
            changedUpstreamTexts: ['count' => 0, 'keys' => []],
            resource: $resource ?? ['group' => ResourceGroup::Duas->value, 'source_key' => self::RESOURCE_KEY, 'version_before' => 0, 'version_after' => null, 'fingerprint' => null],
            issues: array_map(
                static fn (AzkarImportIssue $issue): array => [
                    'severity' => $issue->severity,
                    'code' => $issue->code,
                    'path' => $issue->path,
                    'entry' => $issue->entryKey,
                ],
                $issues,
            ),
        );
    }

    private function fromAllowListIssue(AllowListIssue $issue): AzkarImportIssue
    {
        $severity = $issue->severity === AllowListIssue::ERROR ? AzkarImportIssue::ERROR : AzkarImportIssue::WARNING;

        return new AzkarImportIssue($severity, $issue->code, 'allow_list', null, $issue->id);
    }

    private function hasKeep(AllowList $list, AllowListGroup $group): bool
    {
        foreach ($list->keep() as $item) {
            if ($item->group === $group) {
                return true;
            }
        }

        return false;
    }

    private function quranMatcher(): QuranSpanMatcher
    {
        if (app()->bound(QuranSpanMatcher::class)) {
            return app(QuranSpanMatcher::class);
        }

        return QuranSpanMatcher::fromTanzilFiles(QuranSpanMatcher::uthmaniPath(), QuranSpanMatcher::simplePath(), app(SearchTextNormalizer::class));
    }

    /**
     * @return array<string, mixed>
     */
    private function write(DuasImportPlan $plan, int $sourceId, string $fingerprint, bool $buildPacks, bool $deferPack): array
    {
        return DB::transaction(function () use ($plan, $sourceId, $fingerprint, $buildPacks, $deferPack): array {
            $resource = $this->resources->findBySource($sourceId, ResourceGroup::Duas, self::RESOURCE_KEY)
                ?? $this->resources->create([
                    'source_id' => $sourceId,
                    'group' => ResourceGroup::Duas,
                    'source_key' => self::RESOURCE_KEY,
                    'name' => self::RESOURCE_KEY,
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

            $this->duas->replaceForResource($resource->id, $plan);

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

    private function snapshotDirectory(): ?string
    {
        $date = (string) config('duas.hadeethenc.snapshot_date', '');
        $pin = (string) config('duas.hadeethenc.snapshot_sha256', '');

        if ($date === '' || $pin === '') {
            return null;
        }

        $directory = SourceCache::path('duas/hadeethenc/'.$date);

        return is_dir($directory) ? $directory : null;
    }

    /**
     * @return array<string, list<array<string, mixed>>>
     */
    private function optionalConfigArray(string $file): array
    {
        $path = config_path($file.'.php');

        if (! is_file($path)) {
            return [];
        }

        $value = require $path;

        return is_array($value) ? $value : [];
    }

    /**
     * @param  list<ImportIssue>  $issues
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
}
