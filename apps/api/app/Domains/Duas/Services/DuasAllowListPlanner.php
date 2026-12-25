<?php

declare(strict_types=1);

namespace App\Domains\Duas\Services;

use App\Domains\Azkar\Data\ImportIssue;
use App\Domains\Azkar\Services\QuranSpanMatcher;
use App\Domains\Duas\AllowList\AllowList;
use App\Domains\Duas\AllowList\AllowListItem;
use App\Domains\Duas\AllowList\AllowListRef;
use App\Domains\Duas\AllowList\AllowListReport;
use App\Domains\Duas\AllowList\DuaKeys;
use App\Domains\Duas\AllowList\Excerpt;
use App\Domains\Duas\AllowList\ExcerptCutter;
use App\Domains\Duas\AllowList\QuranSpan;
use App\Domains\Duas\Data\DuasImportPlan;
use App\Domains\Duas\Data\DuasImportStats;
use App\Domains\Duas\Enums\AllowListGroup;
use App\Domains\Duas\Exceptions\DuasAllowListException;
use App\Domains\Duas\Exceptions\DuasSourceException;
use App\Domains\Duas\Exceptions\DuaTextRuleException;
use App\Domains\Duas\Sources\HadithDuaReader;
use App\Domains\Duas\Sources\MasnunSnapshotReader;
use App\Domains\Duas\Sources\SunnahHisnReader;
use App\Support\QuranText\SearchTextNormalizer;
use Carbon\CarbonImmutable;

/**
 * Builds the dua tables from the reviewed allow-list (ADR 0105, step 7). Values only: no database, no HTTP. Only kept items
 * are read; a stale item is skipped; English is stored for whole Masnun and whole hisn items only.
 */
final class DuasAllowListPlanner
{
    private const array ACCEPTED_REFS = ['candidate', 'candidate_renumber_pending', 'reviewed'];

    /** @var list<ImportIssue> */
    private array $issues = [];

    private DuasImportStats $stats;

    /** @var list<array<string, mixed>> */
    private array $records = [];

    /** @var list<QuranSpan> */
    private array $groupQuranSpans = [];

    /** @var list<array{key: string, span: QuranSpan}> */
    private array $groupQuranKeys = [];

    /** @var array<int, array{id: int, source_category_id: int, title: string, source_key: string}> */
    private array $chapters = [];

    /** @var array<int, true> sub-category indexes used by an item */
    private array $usedSubs = [];

    /** @var array<string, int> */
    private array $categoryIndex = [];

    /** @var list<array{index: int, id: int, category: string, title: string, ids: list<int>}> */
    private array $subCategories = [];

    /** @var list<array{url: string, name: string}> */
    private array $categories = [];

    public function __construct(
        private readonly QuranDuaReferencePolicy $quranPolicy,
        private readonly SearchTextNormalizer $normalizer,
        private readonly DuasTopicPolicy $topicPolicy,
        private readonly DuaHadithRowBuilder $hadithRows,
        private readonly DuaSourcedTextBuilder $sourcedTexts,
        private readonly AllowListWordConverter $words,
    ) {}

    /**
     * @param  array<int, array<string, mixed>>  $hadeethRecords  keyed by HadeethEnc id; [] when unavailable
     * @param  list<array{id: int, source_category_id: int, title: string, position: int}>  $hadeethGroups
     * @param  array<int, int>  $hadeethPrimaryGroup
     * @param  array<string, mixed>  $quranMap  the old config/duas_quran_map.php, used for the key aliases only
     * @param  array<string, mixed>  $topicConfig
     * @param  list<string>  $knownTopicIds
     * @param  array<string, mixed>  $collectionBooks
     * @return array{plan: DuasImportPlan, issues: list<ImportIssue>}
     */
    public function plan(
        AllowList $list,
        AllowListReport $validation,
        MasnunSnapshotReader $masnun,
        SunnahHisnReader $hisn,
        HadithDuaReader $hadith,
        array $hadeethRecords,
        array $hadeethGroups,
        array $hadeethPrimaryGroup,
        int $masnunSourceId,
        int $hisnSourceId,
        int $hadithSourceId,
        int $hadeethSourceId,
        string $hadeethSourceVersion,
        array $quranMap,
        array $topicConfig,
        array $knownTopicIds,
        array $collectionBooks,
        CarbonImmutable $importedAt,
        ?QuranSpanMatcher $matcher,
    ): array {
        $this->issues = [];
        $this->stats = new DuasImportStats;
        $this->records = [];
        $this->chapters = [];
        $this->usedSubs = [];
        $this->groupQuranSpans = [];
        $this->groupQuranKeys = [];
        $this->loadMasnunCategories($masnun);

        $stale = array_flip($validation->staleIds());

        foreach ($list->keep() as $item) {
            if ($item->group === AllowListGroup::Quran && $item->quran !== null) {
                $this->groupQuranSpans[] = $item->quran;
            }
        }

        foreach ($list->keep() as $item) {
            if (isset($stale[$item->id])) {
                $this->warn('stale_skipped', $item->id);
                $this->stats->skippedStale++;

                continue;
            }

            try {
                match ($item->group) {
                    AllowListGroup::Quran => $this->addQuranGroup($item),
                    AllowListGroup::Masnun => $this->addMasnun($item, $masnun, $masnunSourceId, $matcher),
                    AllowListGroup::Hisn => $this->addHisn($item, $hisn, $hisnSourceId, $matcher),
                    AllowListGroup::Hadith => $this->addHadithDua($item, $hadith, $hadithSourceId, $matcher),
                    AllowListGroup::HadeethEnc => $this->addHadeethEnc($item, $hadeethRecords, $hadeethPrimaryGroup, $hadeethSourceId, $hadeethSourceVersion, $importedAt),
                };
            } catch (DuaTextRuleException $exception) {
                $this->warn($exception->ruleCode, $item->id);
                $this->stats->skippedOther++;
            } catch (DuasAllowListException|DuasSourceException) {
                $this->error('item_unreadable', $item->id);
                $this->stats->skippedOther++;
            }
        }

        usort($this->records, fn (array $a, array $b): int => $this->compareSort($a['sort'], $b['sort']));

        $rows = $this->emitRows($importedAt);
        $aliases = $this->keyAliases($quranMap, $rows['keys']);
        $topicLinks = $this->topicLinks($topicConfig, $knownTopicIds, $rows['keys'], $aliases);
        $groups = [...$this->hadeethGroupRows($hadeethGroups, $rows['hadeethGroupIds']), ...$this->masnunGroupRows(), ...$this->hisnGroupRows()];

        $books = [];

        foreach ($collectionBooks as $slug => $bookNumber) {
            if ($slug === '') {
                continue;
            }

            $books[] = [
                'id' => count($books) + 1,
                'collection_slug' => $slug,
                'book_number' => (string) $bookNumber,
                'position' => count($books) + 1,
            ];
            $this->stats->booksAccepted++;
        }

        return [
            'plan' => new DuasImportPlan(
                items: $rows['items'],
                quranSpans: $rows['quranSpans'],
                groups: $groups,
                hadith: $rows['hadith'],
                links: [],
                collectionRefs: $rows['refs'],
                collectionBooks: $books,
                topicLinks: $topicLinks,
                stats: $this->stats,
                sourcedTexts: $rows['sourcedTexts'],
                keyAliases: $aliases,
                sourcedSegments: $rows['segments'],
            ),
            'issues' => $this->issues,
        ];
    }

    private function addQuranGroup(AllowListItem $item): void
    {
        if ($item->quran === null) {
            throw new DuasAllowListException('A Quran item has no span.');
        }

        $span = $this->words->convert($item->quran);
        $key = DuaKeys::quran($span);

        // Two reviewed spans can become the same app span once Tanzil numbers are converted (a range that is a whole verse).
        foreach ($this->groupQuranKeys as $planned) {
            if ($planned['key'] === $key) {
                $this->warn('duplicate_after_convert', $item->id);

                return;
            }
        }

        $this->addQuranRecord($key, $span, null, null, true);
    }

    /**
     * A render_as_quran span: spans only, no text (ADR 0105, decision 2).
     */
    /**
     * @param  list<int>  $sort  the sort of the source group, so the item stays in place among its sourced neighbours
     */
    private function addRenderAsQuran(AllowListItem $item, string $key, int $sourceId, ?int $groupId, array $sort): void
    {
        $span = $item->renderAsQuran;

        if ($span === null) {
            throw new DuasAllowListException('The item has no render span.');
        }

        $span = $this->words->convert($span);

        foreach ($this->groupQuranSpans as $groupSpan) {
            if ($span->sameAs($groupSpan)) {
                $this->warn('render_as_quran_overlap', $item->id);

                break;
            }
        }

        $this->addQuranRecord($key, $span, $sourceId, $item->id, false, $groupId, $sort);
    }

    /**
     * @param  list<int>|null  $sort  null for a Quran-group item (Quran order)
     */
    private function addQuranRecord(string $key, QuranSpan $span, ?int $sourceId, ?string $sourceKey, bool $fromGroup, ?int $groupId = null, ?array $sort = null): void
    {
        $record = [
            'kind' => 'quran',
            'key' => $key,
            // A render_as_quran item stays in its source group (Masnun sub-category or hisn chapter), not in the Quranic list.
            'group_id' => $groupId,
            'source_id' => $sourceId,
            'source_key' => $sourceKey,
            'sort' => $sort ?? [0, $span->surah, $span->verseFrom, $span->verseTo, $span->wordFrom ?? 0, $key],
            'quran' => $span,
            'hadith' => null,
            'sourced' => null,
            'segments' => [],
            'refs' => [],
        ];

        $this->records[] = $record;

        if ($fromGroup) {
            $this->groupQuranKeys[] = ['key' => $key, 'span' => $span];
        }

        $this->stats->quranAccepted++;
    }

    private function addMasnun(AllowListItem $item, MasnunSnapshotReader $masnun, int $sourceId, ?QuranSpanMatcher $matcher): void
    {
        $primary = $item->masnunPrimaryId();

        if ($primary === null) {
            throw new DuasAllowListException('A Masnun item has no primary id.');
        }

        if ($item->renderAsQuran !== null) {
            $renderSub = $this->subCategoryFor($item->masnunIds);

            if ($renderSub !== null) {
                $this->subCategoryUsed($renderSub);
            }
            $this->addRenderAsQuran($item, DuaKeys::masnun($primary), $sourceId, $renderSub === null ? null : $this->masnunSubGroupId($renderSub),
                [3, $renderSub['index'] ?? PHP_INT_MAX, $renderSub['idIndex'] ?? 0, $primary]);

            return;
        }

        $raw = $masnun->arabicText($primary);

        if ($raw === '') {
            throw new DuasSourceException('The Masnun text is empty.');
        }

        $built = $this->sourcedTexts->build($raw, false, $matcher, $this->quoteSpans($item));
        $this->warnSimilarQuotes($item, $built['similar_quotes']);
        $englishText = $this->englishFor($item, $primary, $masnun, $built['segments']);
        $reference = $this->referenceFor($item, $masnun->reference($primary));
        $refs = $this->refsFor($item);
        $sub = $this->subCategoryFor($item->masnunIds);

        if ($sub === null) {
            $this->warn('no_sub_category', $item->id);
        }

        $key = DuaKeys::masnun($primary);
        $this->records[] = [
            'kind' => 'sourced',
            'key' => $key,
            'group_id' => $sub === null ? null : $this->masnunSubGroupId($sub),
            'source_id' => $sourceId,
            'source_key' => $item->id,
            'sort' => [3, $sub['index'] ?? PHP_INT_MAX, $sub['idIndex'] ?? 0, $primary],
            'quran' => null,
            'hadith' => null,
            'sourced' => $this->sourcedRow('masnun', $built, $englishText, $reference['text'], $reference['raw'], $sourceId, $item, (string) config('duas.masnun.commit'), null),
            'segments' => $built['segments'],
            'refs' => $refs,
        ];

        if ($sub !== null) {
            $this->subCategoryUsed($sub);
        }

        $this->stats->sourcedAccepted++;
        $this->stats->refsAccepted += count($refs);
    }

    private function addHisn(AllowListItem $item, SunnahHisnReader $hisn, int $sourceId, ?QuranSpanMatcher $matcher): void
    {
        $number = $item->sunnahHisnNumber;

        if ($number === null) {
            throw new DuasAllowListException('A hisn item has no number.');
        }

        if ($item->renderAsQuran !== null) {
            $this->addRenderAsQuran($item, DuaKeys::hisn($number), $sourceId, $this->hisnGroupId($item, $hisn, $number), [4, (int) $number]);

            return;
        }

        $raw = $hisn->arabicText($number);

        if ($item->excerpt !== null) {
            $raw = ExcerptCutter::cut($raw, $item->excerpt);
        }

        $built = $this->sourcedTexts->build($raw, true, $matcher, $this->quoteSpans($item));
        $this->warnSimilarQuotes($item, $built['similar_quotes']);
        $englishText = null;

        if ($item->excerpt === null) {
            $englishText = $hisn->englishTranslation($number);

            if ($englishText !== null && str_contains($englishText, '<')) {
                $this->warn('english_markup', $item->id);
                $englishText = null;
            }

            if ($englishText !== null && $this->hasQuranSegment($built['segments'])) {
                $this->warn('english_withheld_quran', $item->id);
                $englishText = null;
            }
        }

        $groupId = $this->hisnGroupId($item, $hisn, $number);

        $this->records[] = [
            'kind' => 'sourced',
            'key' => DuaKeys::hisn($number),
            'group_id' => $groupId,
            'source_id' => $sourceId,
            'source_key' => $item->id,
            'sort' => [4, (int) $number],
            'quran' => null,
            'hadith' => null,
            'sourced' => $this->sourcedRow('sunnah_hisn', $built, $englishText, null, null, $sourceId, $item, $hisn->dumpCompleted(), $item->excerpt),
            'segments' => $built['segments'],
            'refs' => [],
        ];

        $this->stats->sourcedAccepted++;
    }

    /**
     * A reviewed excerpt of one hadith (ADR 0154): a sourced row with no group; its topics come from config duas.dua_topic_overrides.
     */
    private function addHadithDua(AllowListItem $item, HadithDuaReader $hadith, int $sourceId, ?QuranSpanMatcher $matcher): void
    {
        $reviewed = array_values(array_filter($item->refs, static fn (AllowListRef $ref): bool => $ref->status === 'reviewed'));

        if (count($reviewed) !== 1 || $item->excerpt === null) {
            throw new DuasAllowListException('A hadith item needs one reviewed ref and an excerpt.');
        }

        $cut = ExcerptCutter::cut($hadith->arabicText($item->id), $item->excerpt);

        if ($this->sourcedTexts->hasQuote($cut)) {
            $this->warn('quote_in_hadith_excerpt', $item->id);
            $this->stats->skippedOther++;

            return;
        }

        $built = $this->sourcedTexts->build($cut, false, $matcher);
        $this->warnSimilarQuotes($item, $built['similar_quotes']);
        $reference = $hadith->reference($item->id);
        $refs = $this->refsFor($item);

        $this->records[] = [
            'kind' => 'sourced',
            'key' => DuaKeys::hadith($reviewed[0]->collection, $reviewed[0]->number),
            'group_id' => null,
            'source_id' => $sourceId,
            'source_key' => $item->id,
            'sort' => [5, (int) $reviewed[0]->number],
            'quran' => null,
            'hadith' => null,
            'sourced' => $this->sourcedRow('hadith', $built, null, $reference, $reference, $sourceId, $item, $hadith->commit(), $item->excerpt),
            'segments' => $built['segments'],
            'refs' => $refs,
        ];

        $this->stats->sourcedAccepted++;
        $this->stats->refsAccepted += count($refs);
    }

    /**
     * @param  array<int, array<string, mixed>>  $hadeethRecords
     * @param  array<int, int>  $hadeethPrimaryGroup
     */
    private function addHadeethEnc(AllowListItem $item, array $hadeethRecords, array $hadeethPrimaryGroup, int $sourceId, string $sourceVersion, CarbonImmutable $importedAt): void
    {
        if ($hadeethRecords === []) {
            $this->stats->skippedOther++;

            return;
        }

        $id = $item->hadeethencId;
        $record = $id === null ? null : ($hadeethRecords[$id] ?? null);

        if ($id === null || ! is_array($record)) {
            $this->warn('source_missing', $item->id);
            $this->stats->skippedOther++;

            return;
        }

        $text = $record['hadeeth'] ?? null;

        if (! is_string($text) || $text === '') {
            throw new DuasSourceException('The HadeethEnc record has no text.');
        }

        $groupId = $hadeethPrimaryGroup[$id] ?? null;
        $hadithRow = $this->hadithRows->build(0, $id, $record, $sourceId, $sourceVersion, $importedAt);
        $key = DuaKeys::hadeethenc($id);

        if ($item->excerpt === null) {
            $this->records[] = [
                'kind' => 'hadith',
                'key' => $key,
                'group_id' => $groupId,
                'source_id' => $sourceId,
                'source_key' => (string) $id,
                'sort' => [1, $id],
                'quran' => null,
                'hadith' => $hadithRow,
                'sourced' => null,
                'segments' => [],
                'refs' => [],
            ];
            $this->stats->hadithAccepted++;

            return;
        }

        $cut = ExcerptCutter::cut($text, $item->excerpt);

        if ($this->sourcedTexts->hasQuote($cut)) {
            $this->warn('quote_in_hadith_excerpt', $item->id);
            $this->stats->skippedOther++;

            return;
        }

        $this->records[] = [
            'kind' => 'sourced',
            'key' => $key,
            'group_id' => $groupId,
            'source_id' => $sourceId,
            'source_key' => (string) $id,
            'sort' => [2, $id],
            'quran' => null,
            'hadith' => $hadithRow,
            'sourced' => [
                'origin' => 'hadeethenc',
                'text_ar_raw' => $cut,
                'text_ar' => $cut,
                'instruction_ar' => null,
                'text_en' => null,
                'reference' => null,
                'reference_raw' => null,
                'text_search' => $this->normalizer->normalize($cut),
                'source_id' => $sourceId,
                'source_key' => $item->id,
                'source_text_sha256' => (string) $item->sourceTextSha256,
                'excerpt_sha256' => $item->excerpt->sha256,
                'excerpt_segments' => json_encode($item->excerpt->segments, JSON_THROW_ON_ERROR),
                'source_version' => $sourceVersion,
                'imported_at' => $importedAt->format('Y-m-d H:i:s.u'),
            ],
            'segments' => [],
            'refs' => [],
        ];
        $this->stats->sourcedAccepted++;
    }

    /**
     * @param  array{text_ar_raw: string, text_ar: string, instruction_ar: ?string, segments: list<array<string, mixed>>}  $built
     * @return array<string, int|string|null>
     */
    private function sourcedRow(string $origin, array $built, ?string $englishText, ?string $reference, ?string $referenceRaw, int $sourceId, AllowListItem $item, string $sourceVersion, ?Excerpt $excerpt): array
    {
        return [
            'origin' => $origin,
            'text_ar_raw' => $built['text_ar_raw'],
            'text_ar' => $built['text_ar'],
            'instruction_ar' => $built['instruction_ar'],
            'text_en' => $englishText,
            'reference' => $reference,
            'reference_raw' => $referenceRaw,
            'text_search' => $this->normalizer->normalize($built['text_ar']),
            'source_id' => $sourceId,
            'source_key' => $item->id,
            'source_text_sha256' => (string) $item->sourceTextSha256,
            'excerpt_sha256' => $excerpt?->sha256,
            'excerpt_segments' => $excerpt === null ? null : json_encode($excerpt->segments, JSON_THROW_ON_ERROR),
            'source_version' => $sourceVersion,
        ];
    }

    private function warnSimilarQuotes(AllowListItem $item, int $similarQuotes): void
    {
        if ($similarQuotes > 0) {
            $this->warn('quote_similarity_match', $item->id);
        }
    }

    /**
     * @return array{text: ?string, raw: ?string}
     */
    private function referenceFor(AllowListItem $item, string $raw): array
    {
        if ($raw === '') {
            return ['text' => null, 'raw' => null];
        }

        if (! $item->referenceHasGrade) {
            return ['text' => $raw, 'raw' => $raw];
        }

        $display = DuaReferenceDisplay::display($raw, (string) config('duas.reference.grade_pattern'));

        if ($display === null) {
            $this->warn('reference_withheld', $item->id);

            return ['text' => null, 'raw' => $raw];
        }

        if ($display === $raw) {
            $this->warn('grade_not_removed', $item->id);
        }

        return ['text' => $display, 'raw' => $raw];
    }

    /**
     * @param  list<array<string, mixed>>  $segments
     */
    private function englishFor(AllowListItem $item, int $primary, MasnunSnapshotReader $masnun, array $segments): ?string
    {
        try {
            $english = $masnun->englishMeaning($primary);
        } catch (DuasSourceException) {
            $this->warn('english_missing', $item->id);

            return null;
        }

        if ($english !== null && $this->hasQuranSegment($segments)) {
            $this->warn('english_withheld_quran', $item->id);

            return null;
        }

        return $english;
    }

    /**
     * Quote spans in Tanzil word numbers, converted to the app's positions (ADR 0105). A failed one skips the item.
     *
     * @return list<QuranSpan>
     *
     * @throws DuaTextRuleException word_range_unmapped
     */
    private function quoteSpans(AllowListItem $item): array
    {
        return array_map(fn (QuranSpan $span): QuranSpan => $this->words->convert($span), $item->quoteSpans);
    }

    /**
     * @param  list<array<string, mixed>>  $segments
     */
    private function hasQuranSegment(array $segments): bool
    {
        foreach ($segments as $segment) {
            if ($segment['kind'] === 'quran') {
                return true;
            }
        }

        return false;
    }

    /**
     * @return list<array<string, mixed>> ref rows without id and item_id
     */
    private function refsFor(AllowListItem $item): array
    {
        $rows = [];

        foreach ($item->refs as $ref) {
            if (! in_array($ref->status, self::ACCEPTED_REFS, true)) {
                continue;
            }

            $rows[] = [
                'collection_slug' => $ref->collection,
                'hadith_number' => $ref->number,
                'review_status' => $ref->status,
                'evidence' => 'allow_list:'.$item->id,
            ];
        }

        return $rows;
    }

    /**
     * The group of a hisn item's chapter, registering the chapter on first use; null (with a warning) when it has no title.
     */
    private function hisnGroupId(AllowListItem $item, SunnahHisnReader $hisn, string $number): ?int
    {
        $chapter = $hisn->chapter($number);
        $babNumber = (int) $chapter['bab_id'];

        if ($chapter['title'] === '') {
            $this->warn('no_chapter', $item->id);

            return null;
        }

        $groupId = (int) config('duas.group_id_base.sunnah_hisn') + $babNumber;
        $this->chapters[$babNumber] = ['id' => $groupId, 'source_category_id' => $babNumber, 'title' => $chapter['title'], 'source_key' => $chapter['bab_id']];

        return $groupId;
    }

    /**
     * The first sub-category in file order whose dua-ids hold any of the item's masnun ids (addendum 3 of the brief).
     *
     * @param  list<int>  $masnunIds
     * @return array{index: int, id: int, category: string, title: string, ids: list<int>, idIndex: int}|null
     */
    private function subCategoryFor(array $masnunIds): ?array
    {
        foreach ($this->subCategories as $sub) {
            foreach ($sub['ids'] as $position => $duaId) {
                if (in_array($duaId, $masnunIds, true)) {
                    return $sub + ['idIndex' => $position];
                }
            }
        }

        return null;
    }

    /**
     * @param  array{index: int, id: int}  $sub
     */
    private function masnunSubGroupId(array $sub): int
    {
        return (int) config('duas.group_id_base.masnun_sub_category') + $sub['id'];
    }

    private function loadMasnunCategories(MasnunSnapshotReader $masnun): void
    {
        $this->categories = [];
        $this->categoryIndex = [];
        $this->subCategories = [];
        $this->usedSubs = [];

        try {
            $categories = $masnun->categories();
            $subs = $masnun->subCategories();
        } catch (DuasSourceException) {
            $this->error('masnun_categories_unreadable', null);

            return;
        }

        foreach ($categories as $category) {
            if (! is_array($category) || ! is_string($category['url'] ?? null)) {
                continue;
            }

            $this->categories[] = ['url' => $category['url'], 'name' => is_string($category['name'] ?? null) ? $category['name'] : ''];
            $this->categoryIndex[$category['url']] = count($this->categories);
        }

        foreach ($subs as $sub) {
            $id = is_array($sub) ? ($sub['id'] ?? null) : null;

            if (! is_array($sub) || ! (is_int($id) || (is_string($id) && ctype_digit($id)))) {
                continue;
            }

            $this->subCategories[] = [
                'index' => count($this->subCategories),
                'id' => (int) $id,
                'category' => is_string($sub['category'] ?? null) ? $sub['category'] : '',
                'title' => is_string($sub['title'] ?? null) ? $sub['title'] : '',
                'ids' => $this->duaIds($sub['dua-ids'] ?? []),
            ];
        }
    }

    /**
     * @return list<int>
     */
    private function duaIds(mixed $value): array
    {
        if (is_string($value)) {
            $value = json_decode($value, true);
        }

        if (! is_array($value)) {
            return [];
        }

        $ids = [];

        foreach ($value as $id) {
            if (is_int($id) || (is_string($id) && ctype_digit($id))) {
                $ids[] = (int) $id;
            }
        }

        return $ids;
    }

    /**
     * @return list<array<string, int|string|null>>
     */
    private function masnunGroupRows(): array
    {
        $base = (int) config('duas.group_id_base.masnun_category');
        $usedCategories = [];

        foreach ($this->subCategories as $sub) {
            if (isset($this->usedSubs[$sub['index']]) && isset($this->categoryIndex[$sub['category']])) {
                $usedCategories[$this->categoryIndex[$sub['category']]] = true;
            }
        }

        $rows = [];
        $position = 0;

        foreach ($this->categories as $offset => $category) {
            $index = $offset + 1;

            if (! isset($usedCategories[$index])) {
                continue;
            }

            $rows[] = $this->groupRow($base + $index, $index, $category['name'], ++$position, 'masnun', $category['url'], null);
        }

        $position = 0;

        foreach ($this->subCategories as $sub) {
            if (! isset($this->usedSubs[$sub['index']])) {
                continue;
            }

            $parent = isset($this->categoryIndex[$sub['category']]) ? $base + $this->categoryIndex[$sub['category']] : null;
            $rows[] = $this->groupRow($this->masnunSubGroupId($sub), $sub['id'], $sub['title'], ++$position, 'masnun', (string) $sub['id'], $parent);
        }

        return $rows;
    }

    /**
     * @return list<array<string, int|string|null>>
     */
    private function hisnGroupRows(): array
    {
        $rows = [];
        $position = 0;

        ksort($this->chapters);

        foreach ($this->chapters as $chapter) {
            $rows[] = $this->groupRow($chapter['id'], $chapter['source_category_id'], $chapter['title'], ++$position, 'sunnah_hisn', $chapter['source_key'], null);
        }

        return $rows;
    }

    /**
     * @param  array<int, true>  $usedIds
     * @param  list<array{id: int, source_category_id: int, title: string, position: int}>  $hadeethGroups
     * @return list<array<string, int|string|null>>
     */
    private function hadeethGroupRows(array $hadeethGroups, array $usedIds): array
    {
        $limit = (int) config('duas.group_id_base.masnun_category');
        $rows = [];

        foreach ($hadeethGroups as $group) {
            if ($group['id'] >= $limit) {
                $this->error('group_id_collision', (string) $group['id']);
            }

            if (! isset($usedIds[$group['id']])) {
                continue;
            }

            $rows[] = ['id' => $group['id'], 'source_category_id' => $group['source_category_id'], 'title' => $group['title'], 'position' => $group['position'], 'origin' => null, 'source_key' => null, 'parent_id' => null];
        }

        return $rows;
    }

    /**
     * @return array<string, int|string|null>
     */
    private function groupRow(int $id, int $sourceCategoryId, string $title, int $position, string $origin, string $sourceKey, ?int $parentId): array
    {
        return ['id' => $id, 'source_category_id' => $sourceCategoryId, 'title' => $title, 'position' => $position, 'origin' => $origin, 'source_key' => $sourceKey, 'parent_id' => $parentId];
    }

    /**
     * Assigns item ids and positions in the brief's order, and builds every child row with the same item id.
     *
     * @return array<string, mixed>
     */
    private function emitRows(CarbonImmutable $importedAt): array
    {
        $rows = ['items' => [], 'quranSpans' => [], 'hadith' => [], 'sourcedTexts' => [], 'segments' => [], 'refs' => [], 'keys' => [], 'hadeethGroupIds' => []];
        $refId = 0;
        $importedText = $importedAt->format('Y-m-d H:i:s.u');

        foreach ($this->records as $index => $record) {
            $itemId = $index + 1;
            $rows['items'][] = ['id' => $itemId, 'dua_key' => $record['key'], 'kind' => $record['kind'], 'group_id' => $record['group_id'], 'position' => $itemId, 'source_id' => $record['source_id'], 'source_key' => $record['source_key']];
            $rows['keys'][$record['key']] = $itemId;

            if ($record['hadith'] !== null && $record['group_id'] !== null) {
                $rows['hadeethGroupIds'][$record['group_id']] = true;
            }

            if ($record['quran'] !== null) {
                $span = $record['quran'];
                $rows['quranSpans'][] = ['item_id' => $itemId, 'surah' => $span->surah, 'verse_from' => $span->verseFrom, 'verse_to' => $span->verseTo === $span->verseFrom ? null : $span->verseTo, 'word_from' => $span->wordFrom, 'word_to' => $span->wordTo, 'review_status' => 'reviewed', 'rule' => 'allow_list'];
            }

            if ($record['hadith'] !== null) {
                $rows['hadith'][] = ['item_id' => $itemId] + $record['hadith'];
            }

            if ($record['sourced'] !== null) {
                $rows['sourcedTexts'][] = ['item_id' => $itemId] + $record['sourced'] + ['imported_at' => $importedText];
            }

            foreach ($record['segments'] as $segment) {
                $rows['segments'][] = ['item_id' => $itemId] + $segment;
            }

            foreach ($record['refs'] as $ref) {
                $rows['refs'][] = ['id' => ++$refId, 'item_id' => $itemId] + $ref;
            }
        }

        return $rows;
    }

    /**
     * @param  array<string, mixed>  $quranMap
     * @param  array<string, int>  $keys
     * @return list<array{old_key: string, new_key: string}>
     */
    private function keyAliases(array $quranMap, array $keys): array
    {
        $aliases = [];

        foreach ($quranMap as $oldKey => $spans) {
            if (! is_array($spans) || isset($keys[$oldKey])) {
                continue;
            }

            $old = null;

            foreach ($spans as $rawSpan) {
                $parsed = is_array($rawSpan) ? $this->quranPolicy->parse($rawSpan) : null;

                if ($parsed !== null && in_array($parsed['status'], ['reviewed', 'added'], true)) {
                    $old = $parsed;

                    break;
                }
            }

            if ($old === null) {
                continue;
            }

            $candidates = array_values(array_filter(
                $this->groupQuranKeys,
                static fn (array $candidate): bool => $candidate['span']->surah === $old['surah'] && $candidate['span']->verseFrom === $old['from'],
            ));

            if ($candidates === []) {
                $this->warn('alias_target_none', $oldKey);

                continue;
            }

            $oldTo = $old['to'] ?? $old['from'];
            $chosen = null;

            foreach ($candidates as $candidate) {
                if ($candidate['span']->verseTo === $oldTo) {
                    $chosen = $candidate;

                    break;
                }
            }

            if ($chosen === null) {
                usort($candidates, static fn (array $a, array $b): int => [$a['span']->verseTo, $a['span']->wordFrom ?? 0] <=> [$b['span']->verseTo, $b['span']->wordFrom ?? 0]);
                $chosen = $candidates[0];
            }

            $aliases[] = ['old_key' => $oldKey, 'new_key' => $chosen['key']];
            $this->stats->aliasesAccepted++;
        }

        return $aliases;
    }

    /**
     * @param  array<string, mixed>  $topicConfig
     * @param  list<string>  $knownTopicIds
     * @param  array<string, int>  $keys
     * @param  list<array{old_key: string, new_key: string}>  $aliases
     * @return list<array<string, int|string>>
     */
    private function topicLinks(array $topicConfig, array $knownTopicIds, array $keys, array $aliases): array
    {
        $resolved = $this->topicPolicy->resolve($topicConfig, $knownTopicIds);

        foreach ($resolved['invalid'] as $invalidKey) {
            $this->issues[] = new ImportIssue(ImportIssue::ERROR, 'dua_topic_invalid', 'allow_list', null, $invalidKey);
        }

        foreach ($resolved['candidates'] as $candidateKey) {
            $this->warn('dua_topic_candidate', $candidateKey);
        }

        $aliasMap = [];

        foreach ($aliases as $alias) {
            $aliasMap[$alias['old_key']] = $alias['new_key'];
        }

        $links = [];
        $seen = [];

        foreach ($resolved['links'] as $link) {
            $kind = $link['target_kind'];
            $key = $link['target_key'];

            if ($kind === DuasTopicPolicy::TARGET_QURAN && ! isset($keys[$key])) {
                $mapped = $aliasMap[$key] ?? null;

                if ($mapped === null || ! isset($keys[$mapped])) {
                    $this->warn('topic_target_missing', $key);

                    continue;
                }

                $key = $mapped;
            }

            $seenKey = $kind.'|'.$key;

            if (isset($seen[$seenKey])) {
                $this->warn('topic_duplicate', $key);

                continue;
            }

            $seen[$seenKey] = true;
            $links[] = ['id' => count($links) + 1, 'topic_id' => $link['topic_id'], 'target_kind' => $kind, 'target_key' => $key, 'position' => count($links) + 1];
        }

        return [...$links, ...$this->sourcedTopicLinks($knownTopicIds, count($links))];
    }

    /**
     * Hisn duas sit under the home categories (developer, 1 Dec 2026): each hisn item takes the reviewed topic of its chapter
     * in config/azkar_topics.php `chapters` (the same book and chapter numbers as the Azkar Hisn, checked on all 132).
     *
     * @param  list<string>  $knownTopicIds
     * @return list<array<string, int|string>>
     */
    private function sourcedTopicLinks(array $knownTopicIds, int $offset): array
    {
        $chapters = config('azkar_topics.chapters', []);
        $base = (int) config('duas.group_id_base.sunnah_hisn');
        $known = array_flip($knownTopicIds);
        $overrides = config('duas.dua_topic_overrides', []);
        $links = [];

        foreach ($this->records as $record) {
            // Single duas named in config duas.dua_topic_overrides win over the chapter and sub-category maps (ADR 0154).
            $pinned = is_array($overrides) ? ($overrides[$record['key']] ?? null) : null;
            $pinnedTopics = is_array($pinned) ? array_values(array_filter($pinned, static fn (mixed $topic): bool => is_string($topic) && isset($known[$topic]))) : [];

            if ($pinnedTopics !== []) {
                $this->linkDuaTopics($links, $offset, $record['key'], $pinnedTopics);

                continue;
            }

            if (str_starts_with($record['key'], 'hadith:')) {
                $this->warn('hadith_topic_missing', $record['key']);

                continue;
            }

            if (! is_string($record['key']) || ! is_int($record['group_id'])) {
                continue;
            }

            // Masnun items fold into topics by sub-category (config duas.masnun_topic_map).
            if (str_starts_with($record['key'], 'masnun:')) {
                $mapped = config('duas.masnun_topic_map.'.($record['group_id'] - (int) config('duas.group_id_base.masnun_sub_category')));
                $topics = array_values(array_filter(is_array($mapped) ? $mapped : [], static fn (mixed $topic): bool => is_string($topic) && isset($known[$topic])));

                if ($topics === []) {
                    $this->warn('masnun_topic_missing', $record['key']);

                    continue;
                }

                $this->linkDuaTopics($links, $offset, $record['key'], $topics);

                continue;
            }

            if (! str_starts_with($record['key'], 'sunnah-hisn:')) {
                continue;
            }

            $chapterNumber = $record['group_id'] - $base;
            $override = config('duas.hisn_topic_overrides.'.$chapterNumber);
            $row = is_array($chapters) ? ($chapters[$chapterNumber] ?? null) : null;
            $topics = is_array($override)
                ? array_values(array_filter($override, is_string(...)))
                : (is_array($row) && ($row['status'] ?? null) === DuasTopicPolicy::REVIEWED && is_string($row['topic'] ?? null) ? [$row['topic']] : []);
            $topics = array_values(array_filter($topics, static fn (string $topic): bool => isset($known[$topic])));

            if ($topics === []) {
                $this->warn('hisn_topic_missing', $record['key']);

                continue;
            }

            $this->linkDuaTopics($links, $offset, $record['key'], $topics);
        }

        return $links;
    }

    /**
     * @param  list<array<string, int|string>>  $links  appended to, so ids and positions follow on from the existing links
     * @param  list<string>  $topics
     */
    private function linkDuaTopics(array &$links, int $offset, string $key, array $topics): void
    {
        foreach ($topics as $topic) {
            $position = $offset + count($links) + 1;
            $links[] = ['id' => $position, 'topic_id' => $topic, 'target_kind' => DuasTopicPolicy::TARGET_DUA, 'target_key' => $key, 'position' => $position];
        }
    }

    /**
     * @param  array{index: int}  $sub
     */
    private function subCategoryUsed(array $sub): void
    {
        $this->usedSubs[$sub['index']] = true;
    }

    /**
     * @param  array<mixed>  $a
     * @param  array<mixed>  $b
     */
    private function compareSort(array $a, array $b): int
    {
        foreach ($a as $position => $value) {
            $comparison = $value <=> $b[$position];

            if ($comparison !== 0) {
                return $comparison;
            }
        }

        return 0;
    }

    private function warn(string $code, ?string $id): void
    {
        $this->issues[] = new ImportIssue(ImportIssue::WARNING, $code, 'allow_list', null, $id);
    }

    private function error(string $code, ?string $id): void
    {
        $this->issues[] = new ImportIssue(ImportIssue::ERROR, $code, 'allow_list', null, $id);
    }
}
