<?php

declare(strict_types=1);

namespace App\Domains\Duas\Services;

use App\Support\QuranText\SearchTextNormalizer;
use Carbon\CarbonImmutable;

/**
 * One dua_hadith row from a pinned HadeethEnc record (moved out of DuasImportPlanner, ADR 0105 step 7).
 */
final class DuaHadithRowBuilder
{
    public function __construct(private readonly SearchTextNormalizer $normalizer) {}

    /**
     * @param  array<string, mixed>  $record
     * @return array<string, int|string|null>
     */
    public function build(int $itemId, int $hadeethId, array $record, int $sourceId, string $sourceVersion, CarbonImmutable $importedAt): array
    {
        $text = (string) ($record['hadeeth'] ?? '');
        $siteUrl = rtrim((string) config('duas.hadeethenc.site_url'), '/').'/'.$hadeethId;
        $rawJson = json_encode($record, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);

        return [
            'item_id' => $itemId,
            'hadeeth_id' => $hadeethId,
            'title' => (string) ($record['title'] ?? ''),
            'hadeeth' => $text,
            'attribution' => (string) ($record['attribution'] ?? ''),
            'grade' => isset($record['grade']) && is_string($record['grade']) ? $record['grade'] : null,
            'explanation' => isset($record['explanation']) && is_string($record['explanation']) ? $record['explanation'] : null,
            'reference' => isset($record['reference']) && is_string($record['reference']) ? $record['reference'] : null,
            'hints' => isset($record['hints']) ? json_encode($record['hints'], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE) : null,
            'text_search' => $this->normalizer->normalize($text),
            'source_url' => $siteUrl,
            'source_id' => $sourceId,
            'source_key' => (string) $hadeethId,
            'source_text_sha256' => hash('sha256', $rawJson),
            'source_version' => $sourceVersion,
            'imported_at' => $importedAt->format('Y-m-d H:i:s.u'),
        ];
    }
}
