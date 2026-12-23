<?php

declare(strict_types=1);

namespace App\Domains\Mushaf\Services;

use App\Domains\Content\Enums\ResourceGroup;
use App\Domains\Content\Enums\TextDirection;
use App\Domains\Content\Jobs\BuildContentPackJob;
use App\Domains\Content\Models\Resource;
use App\Domains\Content\Repositories\Contracts\ResourceRepository;
use App\Domains\Mushaf\Enums\RiwayahTextImportOutcome;
use App\Domains\Mushaf\Exceptions\RiwayahTextException;
use App\Domains\Mushaf\Records\RiwayahTextEdition;
use App\Domains\Mushaf\Records\RiwayahTextImportResult;
use App\Domains\Mushaf\Sources\RiwayahTextSource;
use Illuminate\Support\Facades\DB;

/**
 * Writes one resource per riwayah (ADR 0100). Every riwayah is verified first, so a refused file writes nothing. The version
 * bumps only when the text, font or ayah map hash changes; a second run writes nothing. The ayahs live in the pack, not in the
 * database.
 */
final class RiwayahTextImporter
{
    public function __construct(
        private readonly RiwayahTextSource $source,
        private readonly ResourceRepository $resources,
    ) {}

    /**
     * @return list<RiwayahTextImportResult>
     *
     * @throws RiwayahTextException when a riwayah is refused or the content source row is missing
     */
    public function run(bool $deferPack = false): array
    {
        $sourceId = $this->resources->sourceId($this->sourceCode());

        if ($sourceId === null) {
            throw new RiwayahTextException('Content source ['.$this->sourceCode().'] is missing.');
        }

        $editions = [];

        foreach ($this->configuredKeys() as $key) {
            $editions[] = $this->source->load($key);
        }

        return DB::transaction(function () use ($editions, $sourceId, $deferPack): array {
            $results = [];

            foreach ($editions as $edition) {
                $results[] = $this->write($edition, $sourceId, $deferPack);
            }

            return $results;
        });
    }

    private function write(RiwayahTextEdition $edition, int $sourceId, bool $deferPack): RiwayahTextImportResult
    {
        $fingerprint = $this->fingerprint($edition);
        $existing = $this->resources->findBySource($sourceId, ResourceGroup::RiwayahText, $edition->key);

        if ($existing instanceof Resource && $existing->import_fingerprint !== null && hash_equals($existing->import_fingerprint, $fingerprint)) {
            return new RiwayahTextImportResult($edition->key, RiwayahTextImportOutcome::Unchanged, $existing->version);
        }

        $names = $this->names($edition->key);

        $resource = $existing ?? $this->resources->create([
            'source_id' => $sourceId,
            'group' => ResourceGroup::RiwayahText,
            'source_key' => $edition->key,
            'name' => $names['name'],
            'name_ar' => $names['name_ar'],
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

        if (! $deferPack) {
            BuildContentPackJob::dispatch($resource->id);
        }

        return new RiwayahTextImportResult(
            $edition->key,
            $existing instanceof Resource ? RiwayahTextImportOutcome::Updated : RiwayahTextImportOutcome::Created,
            $resource->version,
        );
    }

    /**
     * The hashes that decide a new version: the text, the font and the ayah map.
     */
    private function fingerprint(RiwayahTextEdition $edition): string
    {
        return hash('sha256', implode("\n", [$edition->key, $edition->textSha256, $edition->fontSha256, $edition->mapSha256]));
    }

    /**
     * @return array{name: string, name_ar: string}
     */
    private function names(string $key): array
    {
        $entry = config('riwayah-text.riwayat.'.$key);

        return [
            'name' => is_array($entry) && is_string($entry['name'] ?? null) ? $entry['name'] : $key,
            'name_ar' => is_array($entry) && is_string($entry['name_ar'] ?? null) ? $entry['name_ar'] : $key,
        ];
    }

    /**
     * @return list<string>
     */
    private function configuredKeys(): array
    {
        $riwayat = config('riwayah-text.riwayat');

        return is_array($riwayat) ? array_map(strval(...), array_keys($riwayat)) : [];
    }

    private function sourceCode(): string
    {
        $code = config('riwayah-text.source_code');

        return is_string($code) && $code !== '' ? $code : 'itqan-riwayah-text';
    }
}
