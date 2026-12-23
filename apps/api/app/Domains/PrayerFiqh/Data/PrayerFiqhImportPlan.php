<?php

declare(strict_types=1);

namespace App\Domains\PrayerFiqh\Data;

use Spatie\LaravelData\Data;

/** Normalised rows ready for persistence after JSON validation. */
final class PrayerFiqhImportPlan extends Data
{
    /**
     * @param  list<array{
     *     slug: string,
     *     position: int,
     *     title_ar: string,
     *     title_en: string,
     *     summary_ar: string|null,
     *     summary_en: string|null,
     * }>  $topics
     * @param  list<array{
     *     topic_slug: string,
     *     slug: string,
     *     position: int,
     *     kind: string,
     *     parent_slug: string|null,
     *     title_ar: string|null,
     *     title_en: string|null,
     *     body_ar: string,
     *     body_en: string,
     * }>  $items
     * @param  list<array{
     *     item_slug: string,
     *     position: int,
     *     label_ar: string,
     *     label_en: string,
     *     quote_ar: string|null,
     *     quote_en: string|null,
     * }>  $references
     */
    public function __construct(
        public readonly string $catalogueSlug,
        public readonly string $sourceVersion,
        public readonly array $topics,
        public readonly array $items,
        public readonly array $references,
        public readonly string $sourceSha256,
    ) {}
}
