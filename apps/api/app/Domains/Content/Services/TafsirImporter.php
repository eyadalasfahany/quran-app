<?php

declare(strict_types=1);

namespace App\Domains\Content\Services;

use App\Domains\Content\Enums\LanguageCode;
use App\Domains\Content\Enums\ResourceGroup;
use App\Domains\Content\Enums\TextDirection;
use App\Domains\Content\Events\ResourceContentChanged;
use App\Domains\Content\Exceptions\TafsirImportException;
use App\Domains\Content\Models\Resource;
use App\Domains\Content\Repositories\Contracts\ResourceRepository;
use App\Domains\Content\Repositories\Contracts\TafsirEntryRepository;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/**
 * Imports the tafsirs of config/tafsirs.php as ordinary `tafsirs` resources (ADR 0144), so packs, the manifest and the app
 * treat them like the Quran Foundation ones. An unchanged book writes nothing.
 */
final class TafsirImporter
{
    public function __construct(
        private readonly TafsirFileReader $files,
        private readonly ResourceRepository $resources,
        private readonly TafsirEntryRepository $entries,
    ) {}

    /**
     * @param  array{path: string, sha256: string, name: string, name_ar: string, author_name: string, removed_pattern: string|null, misplaced: list<string>}  $book
     * @return int<0, max>|null the passages written, or null when the book is unchanged
     */
    public function import(string $sourceKey, array $book, bool $deferPack): ?int
    {
        $sourceId = $this->resources->sourceId((string) config('tafsirs.source_code'))
            ?? throw new TafsirImportException('The content source of the tafsirs is missing.');
        $fingerprint = hash('sha256', json_encode([config('tafsirs.importer_version'), $sourceKey, $book['sha256'], array_diff_key($book, ['path' => true])], JSON_THROW_ON_ERROR));
        $existing = $this->resources->findBySource($sourceId, ResourceGroup::Tafsirs, $sourceKey);

        if ($existing?->import_fingerprint === $fingerprint && $existing->is_active) {
            return null;
        }

        $passages = $this->files->passages($book['path'], $book['sha256'], $book['misplaced']);

        $resource = DB::transaction(function () use ($sourceId, $sourceKey, $book, $fingerprint, $existing, $passages): Resource {
            $resource = $existing ?? $this->resources->create([
                'source_id' => $sourceId,
                'group' => ResourceGroup::Tafsirs,
                'source_key' => $sourceKey,
                'version' => 0,
                'changes_floor_version' => 0,
                'is_active' => true,
            ]);
            $resource->fill([
                'name' => $book['name'],
                'name_ar' => $book['name_ar'],
                'author_name' => $book['author_name'],
                'language_name' => 'arabic',
                'language_code' => LanguageCode::Arabic->value,
                'direction' => TextDirection::Rtl,
                'version' => $resource->version + 1,
                'changes_floor_version' => $resource->version + 1,
                'is_active' => true,
                'synced_at' => CarbonImmutable::now('UTC'),
            ]);
            $resource->import_fingerprint = $fingerprint;
            $this->resources->save($resource);

            $this->entries->deleteForResource($resource->id);

            foreach (array_chunk($passages, 200) as $chunk) {
                $this->entries->insert(array_map(fn (array $passage): array => [
                    'resource_id' => $resource->id,
                    'group_tafsir_id' => $passage['first_verse_id'],
                    'first_verse_id' => $passage['first_verse_id'],
                    'last_verse_id' => $passage['last_verse_id'],
                    'first_verse_key' => $passage['first_verse_key'],
                    'last_verse_key' => $passage['last_verse_key'],
                    'html' => $this->files->html($passage['text'], $book['removed_pattern']),
                    'source_hash' => hash('sha256', $passage['text']),
                ], $chunk));
            }

            return $resource;
        });

        if (! $deferPack) {
            ResourceContentChanged::dispatch($resource->id, $resource->version);
        }

        return count($passages);
    }
}
