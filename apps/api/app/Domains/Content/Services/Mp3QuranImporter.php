<?php

declare(strict_types=1);

namespace App\Domains\Content\Services;

use App\Domains\Content\Enums\ResourceGroup;
use App\Domains\Content\Events\ResourceContentChanged;
use App\Domains\Content\Models\Recitation;
use App\Domains\Content\Models\Resource;
use App\Domains\Content\Mp3Quran\Mp3QuranFileId;
use App\Domains\Content\Mp3Quran\Mp3QuranImportReport;
use App\Domains\Content\Mp3Quran\Mp3QuranManifest;
use App\Domains\Content\Mp3Quran\Mp3QuranManifestData;
use App\Domains\Content\Mp3Quran\Mp3QuranManifestException;
use App\Domains\Content\Mp3Quran\Mp3QuranMoshaf;
use App\Domains\Content\Mp3Quran\ReciterSource;
use App\Domains\Content\Repositories\Contracts\ChapterAudioFileRepository;
use App\Domains\Content\Repositories\Contracts\RecitationRepository;
use App\Domains\Content\Repositories\Contracts\RecitationTimingRepository;
use App\Domains\Content\Repositories\Contracts\ResourceRepository;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/**
 * Imports the committed MP3Quran manifest into the content tables (ADR 0061). Idempotent: a moshaf whose fingerprint,
 * active flag and reason are unchanged writes nothing. Reads only the manifest file and the database.
 *
 * @phpstan-type Outcome array{outcome: 'created'|'updated'|'unchanged', resourceId: int, version: int, active: bool}
 */
final class Mp3QuranImporter
{
    private const string FORMAT = 'mp3';

    private readonly ReciterSource $source;

    public function __construct(
        private readonly Mp3QuranManifest $manifest,
        private readonly ResourceRepository $resources,
        private readonly RecitationRepository $recitations,
        private readonly ChapterAudioFileRepository $files,
        private readonly RecitationTimingRepository $timings,
        private readonly ResourceVersionService $versions,
        private readonly RecitationSegmentsFlagService $flags,
        ?ReciterSource $source = null,
    ) {
        $this->source = $source ?? ReciterSource::mp3quran();
    }

    /**
     * @param  string|null  $manifestPath  absolute path to the manifest; null reads quran.mp3quran_manifest_path
     *
     * @throws Mp3QuranManifestException when the manifest is refused or the source row is missing
     */
    public function import(bool $deferPack = false, bool $dryRun = false, ?string $manifestPath = null): Mp3QuranImportReport
    {
        $data = $this->manifest->load($manifestPath ?? (string) config($this->source->manifestPathConfig));
        $sourceId = $this->resources->sourceId($this->source->contentSource);

        if ($sourceId === null) {
            throw new Mp3QuranManifestException('content source '.$this->source->contentSource.' is not seeded');
        }

        if ($dryRun) {
            DB::beginTransaction();
        }

        try {
            return $this->run($data, $sourceId, $deferPack, $dryRun);
        } finally {
            if ($dryRun) {
                DB::rollBack();
            }
        }
    }

    private function run(Mp3QuranManifestData $data, int $sourceId, bool $deferPack, bool $dryRun): Mp3QuranImportReport
    {
        $duplicates = $this->source->duplicatesConfig === null ? [] : (array) config($this->source->duplicatesConfig);
        $held = $this->configIds($this->source->heldMoshafsConfig);
        $counts = ['created' => 0, 'updated' => 0, 'unchanged' => 0, 'hidden' => 0, 'deactivated' => 0, 'files' => 0, 'surahsWithoutFile' => 0];
        $events = [];
        $listed = [];

        foreach ($data->invalid as $skipped) {
            if ($skipped['moshaf_id'] !== null) {
                $listed[] = (string) $skipped['moshaf_id'];
            }
        }

        foreach ($data->moshafs as $moshaf) {
            $listed[] = (string) $moshaf->moshafId;
            $reason = $this->hiddenReason($moshaf->moshafId, $duplicates, $held);
            $hidden = $reason !== null;
            $counts['hidden'] += $hidden ? 1 : 0;
            $counts['files'] += count($moshaf->files);
            $counts['surahsWithoutFile'] += $this->surahsWithoutFile($moshaf);

            $outcome = DB::transaction(fn (): array => $this->writeMoshaf($moshaf, $sourceId, $hidden, $reason));

            $counts[$outcome['outcome']]++;

            if ($outcome['outcome'] !== 'unchanged' && $outcome['active']) {
                $events[] = [$outcome['resourceId'], $outcome['version']];
            }
        }

        $counts['deactivated'] = $this->deactivateRemoved($sourceId, $listed);

        if (! $deferPack && ! $dryRun) {
            foreach ($events as [$resourceId, $version]) {
                ResourceContentChanged::dispatch($resourceId, $version);
            }
        }

        return new Mp3QuranImportReport(
            created: $counts['created'],
            updated: $counts['updated'],
            unchanged: $counts['unchanged'],
            hidden: $counts['hidden'],
            deactivated: $counts['deactivated'],
            files: $counts['files'],
            surahsWithoutFile: $counts['surahsWithoutFile'],
            skipped: $data->invalid,
        );
    }

    /**
     * @return Outcome
     */
    private function writeMoshaf(Mp3QuranMoshaf $moshaf, int $sourceId, bool $hidden, ?string $reason): array
    {
        $sourceKey = (string) $moshaf->moshafId;
        $existing = $this->resources->findBySource($sourceId, ResourceGroup::ChapterRecitations, $sourceKey);
        $isNew = ! $existing instanceof Resource;

        $resource = $existing ?? $this->resources->create([
            'source_id' => $sourceId,
            'group' => ResourceGroup::ChapterRecitations,
            'source_key' => $sourceKey,
            'name' => $moshaf->nameEn,
            'name_ar' => $moshaf->nameAr,
            'language_code' => null,
            'direction' => null,
            'version' => 0,
            'changes_floor_version' => 0,
            'is_active' => true,
        ]);

        $riwayah = $this->riwayahFor($moshaf);
        $previousRecitation = $this->recitations->findForResource($resource->id);
        $keepsWordSegments = $previousRecitation instanceof Recitation && $previousRecitation->has_word_segments;
        $recitation = $this->recitations->upsertForResource($resource->id, [
            'reciter_name' => $moshaf->nameEn,
            'reciter_name_ar' => $moshaf->nameAr,
            'style' => $this->style($moshaf->moshafName),
            'qirat' => $riwayah['qirat'],
            'riwayah_key' => $riwayah['key'],
            'has_word_segments' => $keepsWordSegments,
        ]);

        $fileRows = [];
        $desiredIds = [];

        foreach ($moshaf->files as $file) {
            $id = Mp3QuranFileId::for($moshaf->moshafId, $file->surah, $this->source);
            $desiredIds[] = $id;
            $fileRows[] = [
                'id' => $id,
                'recitation_id' => $recitation->id,
                'chapter_id' => $file->surah,
                'audio_url' => $file->url,
                'size_bytes' => $file->bytes,
                'duration_ms' => $file->durationMs,
                'format' => self::FORMAT,
                'first_ayah' => $file->firstAyah,
                'last_ayah' => $file->lastAyah,
            ];
        }

        // Pilot cleanup (ADR 0061): an MP3Quran recitation owns no QF-style timing rows. Runs on every import.
        $previousFileIds = $this->files->idsFor($recitation->id);
        $timingsDeleted = $this->timings->deleteForFiles(array_values(array_unique([...$previousFileIds, ...$desiredIds])));
        $filesDeleted = $this->files->deleteForRecitationExcept($recitation->id, $desiredIds);

        foreach ($fileRows as $row) {
            $this->files->upsert($row);
        }

        $active = ! $hidden;
        $fingerprint = $this->fingerprint($moshaf);
        $changed = $isNew
            || $resource->import_fingerprint === null
            || ! hash_equals($resource->import_fingerprint, $fingerprint)
            || $resource->is_active !== $active
            || $resource->unavailable_reason !== $reason
            || $filesDeleted > 0
            || $timingsDeleted > 0;

        if (! $changed) {
            return ['outcome' => 'unchanged', 'resourceId' => $resource->id, 'version' => $resource->version, 'active' => $active];
        }

        $resource->import_fingerprint = $fingerprint;
        $resource->is_active = $active;
        $resource->unavailable_reason = $reason;
        $resource->name = $moshaf->nameEn;
        $resource->name_ar = $moshaf->nameAr;
        $resource->synced_at = CarbonImmutable::now();

        $version = $this->versions->bumpWithFloor($resource);
        $this->flags->refresh($recitation->id);

        return ['outcome' => $isNew ? 'created' : 'updated', 'resourceId' => $resource->id, 'version' => $version, 'active' => $active];
    }

    /**
     * Why a moshaf is hidden (resource inactive). Null when shown.
     *
     * The order is the source's (ReciterSource): a duplicate of a QF reciter wins over everything (ADR 0124 decision 4),
     * then the released list when the source has one, then the held list. MP3Quran: duplicates, then held. Way2Quran
     * (ADR 0074 decision 8): hidden as held unless its id is in the released list. Itqan: duplicates, then released.
     *
     * @param  array<array-key, mixed>  $duplicates  moshaf id => QF chapter reciter source_key
     * @param  list<int>  $held
     */
    private function hiddenReason(int $moshafId, array $duplicates, array $held): ?string
    {
        if ($this->source->duplicatesConfig !== null && array_key_exists($moshafId, $duplicates)) {
            return 'duplicate_of_qf:'.(string) $duplicates[$moshafId];
        }

        if ($this->source->releasedConfig !== null) {
            return in_array($moshafId, $this->configIds($this->source->releasedConfig), true) ? null : 'held';
        }

        return in_array($moshafId, $held, true) ? 'held' : null;
    }

    /**
     * The qirat and riwayah_key of the moshaf's riwayah. The parser only passes shipped riwayat, so a miss is a guard.
     *
     * @return array{key: string, qirat: string}
     *
     * @throws Mp3QuranManifestException
     */
    private function riwayahFor(Mp3QuranMoshaf $moshaf): array
    {
        $riwayah = $this->source->riwayahMap()[$moshaf->riwayah] ?? null;

        if ($riwayah === null) {
            throw new Mp3QuranManifestException('riwayah of recitation '.$moshaf->moshafId.' is not shipped');
        }

        return $riwayah;
    }

    /**
     * The ids listed under a config key, as ints. A null key (the source has no such list) gives none.
     *
     * @return list<int>
     */
    private function configIds(?string $key): array
    {
        if ($key === null) {
            return [];
        }

        return array_values(array_map('intval', (array) config($key)));
    }

    /**
     * Every mp3quran chapter recitation not listed in the manifest (valid or invalid) and still active is deactivated.
     * Its rows stay, so installed devices keep their files until the next pack build (ADR 0061 decision 13).
     *
     * @param  list<string>  $listed
     */
    private function deactivateRemoved(int $sourceId, array $listed): int
    {
        $deactivated = 0;

        foreach ($this->resources->forGroup($sourceId, ResourceGroup::ChapterRecitations) as $resource) {
            if (! $resource->is_active || in_array((string) $resource->source_key, $listed, true)) {
                continue;
            }

            DB::transaction(function () use ($resource): void {
                $resource->is_active = false;
                $resource->unavailable_reason = 'removed_from_manifest';
                $this->versions->bumpWithFloor($resource);
            });

            $deactivated++;
        }

        return $deactivated;
    }

    private function surahsWithoutFile(Mp3QuranMoshaf $moshaf): int
    {
        $have = array_map(static fn ($file): int => $file->surah, $moshaf->files);

        return count(array_filter($moshaf->surahList, static fn (int $surah): bool => ! in_array($surah, $have, true)));
    }

    /**
     * The text after the last " - " in moshaf_name, looked up in config (ADR 0061). Unknown or missing: null.
     */
    private function style(string $moshafName): ?string
    {
        $position = strrpos($moshafName, ' - ');

        if ($position === false) {
            return null;
        }

        $styles = (array) config('quran.mp3quran_styles');
        $style = $styles[trim(substr($moshafName, $position + 3))] ?? null;

        return is_string($style) ? $style : null;
    }

    private function fingerprint(Mp3QuranMoshaf $moshaf): string
    {
        $riwayah = $this->riwayahFor($moshaf);
        $files = [];

        foreach ($moshaf->files as $file) {
            $entry = [Mp3QuranFileId::for($moshaf->moshafId, $file->surah, $this->source), $file->surah, $file->url, $file->bytes, $file->durationMs, self::FORMAT];

            // Only a partial surah adds its range, so every whole-surah fingerprint is what it was before the field existed.
            if ($file->firstAyah !== null && $file->lastAyah !== null) {
                $entry[] = $file->firstAyah;
                $entry[] = $file->lastAyah;
            }

            $files[] = $entry;
        }

        $payload = [
            'reciter_name' => $moshaf->nameEn,
            'reciter_name_ar' => $moshaf->nameAr,
            'style' => $this->style($moshaf->moshafName),
            'qirat' => $riwayah['qirat'],
            'files' => $files,
        ];

        // Only a non-Hafs riwayah adds its key, so every Hafs fingerprint is what it was before the column existed.
        if ($riwayah['key'] !== 'hafs') {
            $payload['riwayah_key'] = $riwayah['key'];
        }

        return hash('sha256', json_encode($payload, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    }
}
