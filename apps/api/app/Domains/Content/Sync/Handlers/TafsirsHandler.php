<?php

declare(strict_types=1);

namespace App\Domains\Content\Sync\Handlers;

use App\Domains\Content\Data\ContentChangeData;
use App\Domains\Content\Enums\ChangeOperation;
use App\Domains\Content\Enums\ResourceGroup;
use App\Domains\Content\Models\Resource;
use App\Domains\Content\Repositories\Contracts\TafsirEntryRepository;
use App\Domains\Content\Sync\GroupHandler;
use App\Domains\Content\Sync\ReadsSyncRecords;
use App\Domains\Content\Sync\SyncException;
use App\Integrations\QuranFoundation\CatalogEntry;
use App\Integrations\QuranFoundation\ContentCatalogClient;
use App\Integrations\QuranFoundation\Mutation;
use App\Integrations\QuranFoundation\MutationType;
use App\Integrations\QuranFoundation\Snapshot;
use App\Support\Html\HtmlSanitizer;
use Illuminate\Support\Facades\Log;

final class TafsirsHandler implements GroupHandler
{
    use ReadsSyncRecords;

    public function __construct(
        private readonly ContentCatalogClient $catalog,
        private readonly TafsirEntryRepository $entries,
        private readonly HtmlSanitizer $sanitizer,
    ) {}

    public function group(): ResourceGroup
    {
        return ResourceGroup::Tafsirs;
    }

    public function usesCatalog(): bool
    {
        return true;
    }

    /**
     * @return list<CatalogEntry>
     */
    public function catalog(): array
    {
        return $this->catalog->tafsirs();
    }

    /**
     * @return int<0, max>
     */
    public function replaceFromSnapshot(Resource $resource, Snapshot $snapshot): int
    {
        $rows = [];
        $seen = [];
        $fallbacks = [];

        foreach ($snapshot->records as $record) {
            if ($this->isEmptyGroupMember($record)) {
                continue;
            }

            if (($record['group_tafsir_id'] ?? null) === null) {
                $fallbacks[] = $record;
            }

            $row = $this->row($resource, $record);

            if (isset($seen[$row['group_tafsir_id']])) {
                continue;
            }

            $seen[$row['group_tafsir_id']] = true;
            $rows[] = $row;
        }

        if ($fallbacks !== []) {
            Log::warning('Quran Foundation tafsir records have no group id; their record ids are used.', [
                'resource_id' => $resource->source_key,
                'count' => count($fallbacks),
                'record_id' => $this->requiredInt($fallbacks[0], 'id'),
                'verse_key' => $this->optionalString($fallbacks[0], 'verse_key'),
            ]);
        }

        $this->entries->deleteForResource($resource->id);
        $this->entries->insert($rows);

        return count($rows);
    }

    public function applyRow(Resource $resource, Mutation $mutation): ?ContentChangeData
    {
        if ($mutation->type === MutationType::RowDelete) {
            return $this->delete($resource, $mutation);
        }

        if ($mutation->type !== MutationType::RowCreate && $mutation->type !== MutationType::RowUpdate) {
            throw new SyncException('Tafsir sync cannot apply this mutation.');
        }

        if ($mutation->data === null) {
            throw new SyncException('Tafsir record is missing group_tafsir_id.');
        }

        if ($this->isEmptyGroupMember($mutation->data)) {
            return null;
        }

        $row = $this->row($resource, $mutation->data);
        $this->entries->upsert($row);

        return new ContentChangeData(
            entity: 'tafsir_entry',
            entityKey: (string) $row['group_tafsir_id'],
            op: ChangeOperation::Upsert,
            payload: $this->payload($row),
        );
    }

    /**
     * @param  array<string, mixed>  $record
     * @return array{resource_id: int, group_tafsir_id: int, first_verse_id: int, last_verse_id: int, first_verse_key: string, last_verse_key: string, html: string, source_hash: string}
     */
    private function row(Resource $resource, array $record): array
    {
        $text = $this->requiredString($record, 'text');

        return [
            'resource_id' => $resource->id,
            'group_tafsir_id' => $this->groupTafsirId($record),
            'first_verse_id' => $this->intOr($record, 'start_verse_id', 'verse_id'),
            'last_verse_id' => $this->intOr($record, 'end_verse_id', 'verse_id'),
            'first_verse_key' => $this->stringOr($record, 'group_verse_key_from', 'verse_key'),
            'last_verse_key' => $this->stringOr($record, 'group_verse_key_to', 'verse_key'),
            'html' => $this->sanitizer->sanitize($text),
            'source_hash' => hash('sha256', $text),
        ];
    }

    /**
     * QF sends a null group_tafsir_id on some records that carry a group's text: leaders of their own group, and
     * (English Tazkirul Quran, 39:3) the only record of a group keyed on its last verse. Their record id is then used
     * as the group id, which no other group uses. Empty members are skipped before this (isEmptyGroupMember).
     *
     * @param  array<string, mixed>  $record
     */
    private function groupTafsirId(array $record): int
    {
        if (($record['group_tafsir_id'] ?? null) !== null) {
            return $this->requiredInt($record, 'group_tafsir_id');
        }

        return $this->requiredInt($record, 'id');
    }

    /**
     * QF sends some members of a group (English Ibn Kathir, 104:2–9 and 105:2–5) with a null group_tafsir_id and empty
     * text. Their group's leader holds the text for the whole range, so they carry nothing to store.
     *
     * @param  array<string, mixed>  $record
     */
    private function isEmptyGroupMember(array $record): bool
    {
        $text = $record['text'] ?? null;

        return ($record['group_tafsir_id'] ?? null) === null
            && ! $this->isGroupLeader($record)
            && (! is_string($text) || trim($text) === '');
    }

    /**
     * A group leader starts at the verse the record is keyed on and covers a non-empty range from there.
     *
     * @param  array<string, mixed>  $record
     */
    private function isGroupLeader(array $record): bool
    {
        $verse = $this->presentInt($record, 'verse_id');
        $start = $this->presentInt($record, 'start_verse_id');
        $end = $this->presentInt($record, 'end_verse_id');

        return $verse !== null
            && $start !== null
            && $end !== null
            && $verse === $start
            && $end >= $start;
    }

    private function delete(Resource $resource, Mutation $mutation): ContentChangeData
    {
        if ($mutation->recordKey === null || preg_match('/^[0-9]+$/', $mutation->recordKey) !== 1) {
            throw new SyncException('Tafsir delete does not identify a row.');
        }

        $groupTafsirId = (int) $mutation->recordKey;

        if ($this->entries->findByGroup($resource->id, $groupTafsirId) === null) {
            throw new SyncException('Tafsir delete does not identify a row.');
        }

        $this->entries->deleteByGroup($resource->id, $groupTafsirId);

        return new ContentChangeData(
            entity: 'tafsir_entry',
            entityKey: (string) $groupTafsirId,
            op: ChangeOperation::Delete,
            payload: null,
        );
    }

    /**
     * @param  array{resource_id: int, group_tafsir_id: int, first_verse_id: int, last_verse_id: int, first_verse_key: string, last_verse_key: string, html: string, source_hash: string}  $row
     * @return array{resource_id: int, group_tafsir_id: int, first_verse_id: int, last_verse_id: int, html: string}
     */
    private function payload(array $row): array
    {
        return [
            'resource_id' => $row['resource_id'],
            'group_tafsir_id' => $row['group_tafsir_id'],
            'first_verse_id' => $row['first_verse_id'],
            'last_verse_id' => $row['last_verse_id'],
            'html' => $row['html'],
        ];
    }
}
