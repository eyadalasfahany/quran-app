<?php

declare(strict_types=1);

namespace App\Domains\PrayerFiqh\Services;

use App\Domains\PrayerFiqh\Data\PrayerFiqhImportIssue;
use App\Domains\PrayerFiqh\Data\PrayerFiqhImportPlan;

final class PrayerFiqhCatalogueParser
{
    private const int SCHEMA_VERSION = 1;

    /** @var list<string> */
    private const array KINDS = ['rule', 'example', 'case', 'note'];

    /**
     * @return array{plan: PrayerFiqhImportPlan|null, issues: list<PrayerFiqhImportIssue>}
     */
    public function parse(string $path, ?string $expectedCatalogueSlug): array
    {
        $issues = [];

        if (! is_file($path)) {
            $issues[] = new PrayerFiqhImportIssue(PrayerFiqhImportIssue::ERROR, 'file_missing', $path);

            return ['plan' => null, 'issues' => $issues];
        }

        $raw = file_get_contents($path);

        if ($raw === false) {
            $issues[] = new PrayerFiqhImportIssue(PrayerFiqhImportIssue::ERROR, 'file_unreadable', $path);

            return ['plan' => null, 'issues' => $issues];
        }

        $sourceSha256 = hash('sha256', $raw);

        try {
            $decoded = json_decode($raw, true, 512, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            $issues[] = new PrayerFiqhImportIssue(PrayerFiqhImportIssue::ERROR, 'json_invalid', $path);

            return ['plan' => null, 'issues' => $issues];
        }

        if (! is_array($decoded)) {
            $issues[] = new PrayerFiqhImportIssue(PrayerFiqhImportIssue::ERROR, 'json_not_object', $path);

            return ['plan' => null, 'issues' => $issues];
        }

        if (($decoded['schema_version'] ?? null) !== self::SCHEMA_VERSION) {
            $issues[] = new PrayerFiqhImportIssue(PrayerFiqhImportIssue::ERROR, 'schema_version', 'schema_version');
        }

        $catalogueSlug = $decoded['catalogue_slug'] ?? null;

        if (! is_string($catalogueSlug) || $catalogueSlug === '' || strlen($catalogueSlug) > 64) {
            $issues[] = new PrayerFiqhImportIssue(PrayerFiqhImportIssue::ERROR, 'catalogue_slug', 'catalogue_slug');
        } elseif ($expectedCatalogueSlug !== null && $catalogueSlug !== $expectedCatalogueSlug) {
            $issues[] = new PrayerFiqhImportIssue(PrayerFiqhImportIssue::ERROR, 'catalogue_slug_mismatch', 'catalogue_slug');
        }

        $sourceVersion = $decoded['source_version'] ?? null;

        if (! is_string($sourceVersion) || $sourceVersion === '' || strlen($sourceVersion) > 64) {
            $issues[] = new PrayerFiqhImportIssue(PrayerFiqhImportIssue::ERROR, 'source_version', 'source_version');
        }

        $topicsRaw = $decoded['topics'] ?? null;

        if (! is_array($topicsRaw) || $topicsRaw === []) {
            $issues[] = new PrayerFiqhImportIssue(PrayerFiqhImportIssue::ERROR, 'topics_block', 'topics');

            return ['plan' => null, 'issues' => $issues];
        }

        $topics = [];
        $seenTopicSlugs = [];
        $seenTopicPositions = [];
        $items = [];
        $references = [];
        $seenItemSlugs = [];

        foreach ($topicsRaw as $topicIndex => $topicRow) {
            $topicPath = 'topics['.$topicIndex.']';

            if (! is_array($topicRow)) {
                $issues[] = new PrayerFiqhImportIssue(PrayerFiqhImportIssue::ERROR, 'topic_row', $topicPath);

                continue;
            }

            $topicSlug = $topicRow['slug'] ?? null;
            $topicSlugValid = $this->slugValid($topicSlug);

            if (! $topicSlugValid) {
                $issues[] = new PrayerFiqhImportIssue(PrayerFiqhImportIssue::ERROR, 'topic_slug', $topicPath.'.slug');
            } elseif (isset($seenTopicSlugs[$topicSlug])) {
                $issues[] = new PrayerFiqhImportIssue(PrayerFiqhImportIssue::ERROR, 'topic_slug_duplicate', $topicPath.'.slug');
                $topicSlugValid = false;
            } else {
                $seenTopicSlugs[$topicSlug] = true;
            }

            $position = $this->positiveInt($topicRow['position'] ?? null);

            if ($position === null || $position < 1) {
                $issues[] = new PrayerFiqhImportIssue(PrayerFiqhImportIssue::ERROR, 'topic_position', $topicPath.'.position');
            } elseif (isset($seenTopicPositions[$position])) {
                $issues[] = new PrayerFiqhImportIssue(PrayerFiqhImportIssue::ERROR, 'topic_position_duplicate', $topicPath.'.position');
            } else {
                $seenTopicPositions[$position] = true;
            }

            $titleAr = $topicRow['title_ar'] ?? null;
            $titleEn = $topicRow['title_en'] ?? null;

            if (! is_string($titleAr) || $titleAr === '' || mb_strlen($titleAr) > 200) {
                $issues[] = new PrayerFiqhImportIssue(PrayerFiqhImportIssue::ERROR, 'title_ar', $topicPath.'.title_ar');
            }

            if (! is_string($titleEn) || $titleEn === '' || mb_strlen($titleEn) > 200) {
                $issues[] = new PrayerFiqhImportIssue(PrayerFiqhImportIssue::ERROR, 'title_en', $topicPath.'.title_en');
            }

            $summaryAr = $this->optionalText($topicRow['summary_ar'] ?? null);
            $summaryEn = $this->optionalText($topicRow['summary_en'] ?? null);

            if ($summaryAr === false || $summaryEn === false) {
                $issues[] = new PrayerFiqhImportIssue(PrayerFiqhImportIssue::ERROR, 'topic_summary', $topicPath);
            }

            $itemsRaw = $topicRow['items'] ?? null;

            if (! is_array($itemsRaw) || $itemsRaw === []) {
                $issues[] = new PrayerFiqhImportIssue(PrayerFiqhImportIssue::ERROR, 'items_block', $topicPath.'.items');
            }

            if ($topicSlugValid && is_string($topicSlug)) {
                $parsedItems = $this->parseItems(
                    $itemsRaw,
                    $topicSlug,
                    $topicPath,
                    $issues,
                    $seenItemSlugs,
                );
                array_push($items, ...$parsedItems['items']);
                array_push($references, ...$parsedItems['references']);
            }

            if ($topicSlugValid && $position !== null && is_string($titleAr) && is_string($titleEn)) {
                $topics[] = [
                    'slug' => $topicSlug,
                    'position' => $position,
                    'title_ar' => $titleAr,
                    'title_en' => $titleEn,
                    'summary_ar' => is_string($summaryAr) ? $summaryAr : null,
                    'summary_en' => is_string($summaryEn) ? $summaryEn : null,
                ];
            }
        }

        if ($this->hasErrors($issues)) {
            return ['plan' => null, 'issues' => $issues];
        }

        $this->validateParentSlugs($items, $issues);

        if ($this->hasErrors($issues)) {
            return ['plan' => null, 'issues' => $issues];
        }

        usort($topics, static fn (array $a, array $b): int => $a['position'] <=> $b['position']);

        if (! is_string($catalogueSlug) || ! is_string($sourceVersion)) {
            return ['plan' => null, 'issues' => $issues];
        }

        return [
            'plan' => new PrayerFiqhImportPlan(
                catalogueSlug: $catalogueSlug,
                sourceVersion: $sourceVersion,
                topics: $topics,
                items: $items,
                references: $references,
                sourceSha256: $sourceSha256,
            ),
            'issues' => $issues,
        ];
    }

    /**
     * @param  list<PrayerFiqhImportIssue>  $issues
     *
     * @param-out  list<PrayerFiqhImportIssue>  $issues
     *
     * @param  array<string, true>  $seenItemSlugs
     *
     * @param-out  array<string, true>  $seenItemSlugs
     *
     * @return array{items: list<array{topic_slug: string, slug: string, position: int, kind: string, parent_slug: string|null, title_ar: string|null, title_en: string|null, body_ar: string, body_en: string}>, references: list<array{item_slug: string, position: int, label_ar: string, label_en: string, quote_ar: string|null, quote_en: string|null}>}
     */
    private function parseItems(
        mixed $itemsRaw,
        string $topicSlug,
        string $topicPath,
        array &$issues,
        array &$seenItemSlugs,
    ): array {
        $items = [];
        $references = [];

        if (! is_array($itemsRaw)) {
            return ['items' => [], 'references' => []];
        }

        $siblingPositions = [];

        foreach ($itemsRaw as $itemIndex => $itemRow) {
            $itemPath = $topicPath.'.items['.$itemIndex.']';

            if (! is_array($itemRow)) {
                $issues[] = new PrayerFiqhImportIssue(PrayerFiqhImportIssue::ERROR, 'item_row', $itemPath);

                continue;
            }

            $parentSlug = $itemRow['parent_slug'] ?? null;

            if ($parentSlug !== null && $parentSlug !== '' && ! $this->slugValid($parentSlug)) {
                $issues[] = new PrayerFiqhImportIssue(PrayerFiqhImportIssue::ERROR, 'parent_slug', $itemPath.'.parent_slug');
                $parentSlug = null;
            } elseif ($parentSlug === '') {
                $parentSlug = null;
            }

            $parentKey = $parentSlug ?? '';

            $position = $this->positiveInt($itemRow['position'] ?? null);

            if ($position === null || $position < 1) {
                $issues[] = new PrayerFiqhImportIssue(PrayerFiqhImportIssue::ERROR, 'item_position', $itemPath.'.position');
            } elseif (isset($siblingPositions[$parentKey][$position])) {
                $issues[] = new PrayerFiqhImportIssue(PrayerFiqhImportIssue::ERROR, 'item_position_duplicate', $itemPath.'.position');
            } else {
                $siblingPositions[$parentKey][$position] = true;
            }

            $slug = $itemRow['slug'] ?? null;
            $slugValid = $this->slugValid($slug);

            if (! $slugValid) {
                $issues[] = new PrayerFiqhImportIssue(PrayerFiqhImportIssue::ERROR, 'item_slug', $itemPath.'.slug');
            } elseif (! is_string($slug) || isset($seenItemSlugs[$slug])) {
                $issues[] = new PrayerFiqhImportIssue(PrayerFiqhImportIssue::ERROR, 'item_slug_duplicate', $itemPath.'.slug');
                $slugValid = false;
            } else {
                $seenItemSlugs[$slug] = true;
            }

            $kind = $itemRow['kind'] ?? null;

            if (! is_string($kind) || ! in_array($kind, self::KINDS, true)) {
                $issues[] = new PrayerFiqhImportIssue(PrayerFiqhImportIssue::ERROR, 'kind', $itemPath.'.kind');
            }

            $titleAr = $this->optionalShort($itemRow['title_ar'] ?? null);
            $titleEn = $this->optionalShort($itemRow['title_en'] ?? null);

            if ($titleAr === false || $titleEn === false) {
                $issues[] = new PrayerFiqhImportIssue(PrayerFiqhImportIssue::ERROR, 'item_title', $itemPath);
            }

            $bodyAr = $itemRow['body_ar'] ?? null;
            $bodyEn = $itemRow['body_en'] ?? null;

            if (! is_string($bodyAr) || $bodyAr === '') {
                $issues[] = new PrayerFiqhImportIssue(PrayerFiqhImportIssue::ERROR, 'body_ar', $itemPath.'.body_ar');
            }

            if (! is_string($bodyEn) || $bodyEn === '') {
                $issues[] = new PrayerFiqhImportIssue(PrayerFiqhImportIssue::ERROR, 'body_en', $itemPath.'.body_en');
            }

            $refsRaw = $itemRow['references'] ?? null;

            if (! is_array($refsRaw)) {
                $issues[] = new PrayerFiqhImportIssue(PrayerFiqhImportIssue::ERROR, 'references_block', $itemPath.'.references');
                $refsRaw = [];
            }

            if ($slugValid && is_string($kind) && is_string($bodyAr) && is_string($bodyEn) && $position !== null) {
                $items[] = [
                    'topic_slug' => $topicSlug,
                    'slug' => $slug,
                    'position' => $position,
                    'kind' => $kind,
                    'parent_slug' => is_string($parentSlug) ? $parentSlug : null,
                    'title_ar' => is_string($titleAr) ? $titleAr : null,
                    'title_en' => is_string($titleEn) ? $titleEn : null,
                    'body_ar' => $bodyAr,
                    'body_en' => $bodyEn,
                ];

                $refPosition = 0;

                foreach ($refsRaw as $refIndex => $refRow) {
                    $refPosition++;
                    $refPath = $itemPath.'.references['.$refIndex.']';
                    $parsedRef = $this->parseReference($refRow, $refPath, $slug, $refPosition, $issues);

                    if ($parsedRef !== null) {
                        $references[] = $parsedRef;
                    }
                }
            }
        }

        return ['items' => $items, 'references' => $references];
    }

    /**
     * @param  list<PrayerFiqhImportIssue>  $issues
     *
     * @param-out  list<PrayerFiqhImportIssue>  $issues
     *
     * @return array{item_slug: string, position: int, label_ar: string, label_en: string, quote_ar: string|null, quote_en: string|null}|null
     */
    private function parseReference(mixed $refRow, string $refPath, string $itemSlug, int $position, array &$issues): ?array
    {
        if (! is_array($refRow)) {
            $issues[] = new PrayerFiqhImportIssue(PrayerFiqhImportIssue::ERROR, 'reference_row', $refPath);

            return null;
        }

        $labelAr = $refRow['label_ar'] ?? null;
        $labelEn = $refRow['label_en'] ?? null;

        if (! is_string($labelAr) || $labelAr === '' || mb_strlen($labelAr) > 200) {
            $issues[] = new PrayerFiqhImportIssue(PrayerFiqhImportIssue::ERROR, 'label_ar', $refPath.'.label_ar');

            return null;
        }

        if (! is_string($labelEn) || $labelEn === '' || mb_strlen($labelEn) > 200) {
            $issues[] = new PrayerFiqhImportIssue(PrayerFiqhImportIssue::ERROR, 'label_en', $refPath.'.label_en');

            return null;
        }

        $quoteAr = $this->optionalText($refRow['quote_ar'] ?? null);
        $quoteEn = $this->optionalText($refRow['quote_en'] ?? null);

        if ($quoteAr === false || $quoteEn === false) {
            $issues[] = new PrayerFiqhImportIssue(PrayerFiqhImportIssue::ERROR, 'reference_quote', $refPath);

            return null;
        }

        return [
            'item_slug' => $itemSlug,
            'position' => $position,
            'label_ar' => $labelAr,
            'label_en' => $labelEn,
            'quote_ar' => is_string($quoteAr) ? $quoteAr : null,
            'quote_en' => is_string($quoteEn) ? $quoteEn : null,
        ];
    }

    /**
     * @param  list<array{topic_slug: string, slug: string, position: int, kind: string, parent_slug: string|null, title_ar: string|null, title_en: string|null, body_ar: string, body_en: string}>  $items
     * @param  list<PrayerFiqhImportIssue>  $issues
     *
     * @param-out  list<PrayerFiqhImportIssue>  $issues
     */
    private function validateParentSlugs(array $items, array &$issues): void
    {
        $byTopic = [];

        foreach ($items as $item) {
            $byTopic[$item['topic_slug']][$item['slug']] = true;
        }

        foreach ($items as $item) {
            $parent = $item['parent_slug'];

            if ($parent === null) {
                continue;
            }

            if (! isset($byTopic[$item['topic_slug']][$parent])) {
                $issues[] = new PrayerFiqhImportIssue(
                    PrayerFiqhImportIssue::ERROR,
                    'parent_slug_missing',
                    $item['slug'].'.parent_slug',
                );
            }
        }
    }

    private function slugValid(mixed $slug): bool
    {
        return is_string($slug)
            && $slug !== ''
            && strlen($slug) <= 64
            && preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/', $slug) === 1;
    }

    private function positiveInt(mixed $value): ?int
    {
        if (is_int($value)) {
            return $value;
        }

        if (is_string($value) && ctype_digit($value)) {
            return (int) $value;
        }

        return null;
    }

    private function optionalText(mixed $value): string|null|false
    {
        if ($value === null) {
            return null;
        }

        if (! is_string($value)) {
            return false;
        }

        return $value;
    }

    private function optionalShort(mixed $value): string|null|false
    {
        if ($value === null) {
            return null;
        }

        if (! is_string($value)) {
            return false;
        }

        if (mb_strlen($value) > 200) {
            return false;
        }

        return $value;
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
}
