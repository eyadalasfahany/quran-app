<?php

declare(strict_types=1);

namespace App\Domains\Duas\Data;

use Spatie\LaravelData\Data;

/**
 * The rows one Duas import would write (ADR 0044-duas §6).
 *
 * @phpstan-type Row array<string, int|string|null>
 */
final class DuasImportPlan extends Data
{
    /**
     * @param  list<Row>  $items
     * @param  list<Row>  $quranSpans
     * @param  list<Row>  $groups
     * @param  list<Row>  $hadith
     * @param  list<Row>  $links
     * @param  list<Row>  $collectionRefs
     * @param  list<Row>  $collectionBooks
     * @param  list<Row>  $topicLinks
     */
    public function __construct(
        public readonly array $items,
        public readonly array $quranSpans,
        public readonly array $groups,
        public readonly array $hadith,
        public readonly array $links,
        public readonly array $collectionRefs,
        public readonly array $collectionBooks,
        public readonly array $topicLinks,
        public readonly DuasImportStats $stats,
        /** @var list<array<string, mixed>> dua_sourced_texts rows (ADR 0105); empty on the old path */
        public readonly array $sourcedTexts = [],
        /** @var list<array<string, mixed>> dua_key_aliases rows */
        public readonly array $keyAliases = [],
        /** @var list<array<string, mixed>> dua_sourced_segments rows */
        public readonly array $sourcedSegments = [],
    ) {}
}
