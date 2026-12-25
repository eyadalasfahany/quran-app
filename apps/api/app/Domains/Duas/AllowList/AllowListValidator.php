<?php

declare(strict_types=1);

namespace App\Domains\Duas\AllowList;

use App\Domains\Duas\Enums\AllowListDecision;
use App\Domains\Duas\Enums\AllowListGroup;
use App\Domains\Duas\Exceptions\DuasAllowListException;
use App\Domains\Duas\Exceptions\DuasSourceException;
use App\Domains\Duas\Sources\HadithDuaReader;
use App\Domains\Duas\Sources\MasnunSnapshotReader;
use App\Domains\Duas\Sources\SunnahHisnReader;
use App\Support\QuranText\ChapterVerseCounts;
use App\Support\Storage\SourceCache;

/**
 * Says, per item, whether the reviewed allow-list can ship. Reports ids, codes and counts only; never source text.
 */
final class AllowListValidator
{
    private const string SCHEMA = 'duas-v2-review/1';

    private const string EDGE_TRIM = 'closed-list-v1';

    public function __construct(
        private readonly TanzilWordCounts $tanzilWords,
        private readonly SunnahHisnReader $hisn,
        private readonly MasnunSnapshotReader $masnun,
        private readonly HadithDuaReader $hadith,
    ) {}

    public function validate(AllowList $list, ?string $hadeethencDate = null): AllowListReport
    {
        $issues = [];

        $this->checkPin($list, $issues);

        if ($list->schema !== self::SCHEMA) {
            $this->add($issues, AllowListIssue::ERROR, 'schema_mismatch');
        }

        $this->checkStructure($list, $issues);

        foreach ($list->keep() as $item) {
            foreach ($item->quoteSpans as $quoteSpan) {
                $this->checkSpan($quoteSpan, $item->id, $issues);
            }

            if ($item->renderAsQuran !== null) {
                $this->checkSpan($item->renderAsQuran, $item->id, $issues);
            }

            match ($item->group) {
                AllowListGroup::Quran => $this->checkQuranItem($item, $issues),
                AllowListGroup::Masnun => $this->checkMasnunItem($item, $issues),
                AllowListGroup::Hisn => $this->checkHisnItem($item, $issues),
                AllowListGroup::HadeethEnc => null,
                AllowListGroup::Hadith => $this->checkHadithItem($item, $issues),
            };
        }

        $this->checkHadeethEncItems($list, $hadeethencDate ?? (string) config('duas.hadeethenc.snapshot_date'), $issues);

        $counts = $this->counts($list);
        $staleIds = [];

        foreach ($issues as $issue) {
            if (in_array($issue->code, ['stale', 'stale_excerpt'], true) && $issue->id !== null) {
                $staleIds[$issue->id] = true;
            }
        }

        $counts['stale'] = count($staleIds);

        return new AllowListReport($issues, $counts, $list->sha256);
    }

    /**
     * @param  list<AllowListIssue>  $issues
     */
    private function checkPin(AllowList $list, array &$issues): void
    {
        $pin = config('duas.allow_list.sha256');

        if (! is_string($pin) || $pin === '') {
            $this->add($issues, app()->isProduction() ? AllowListIssue::ERROR : AllowListIssue::WARNING, 'pin_not_set');

            return;
        }

        if (! hash_equals($pin, $list->sha256)) {
            $this->add($issues, AllowListIssue::ERROR, 'pin_mismatch');
        }
    }

    /**
     * @param  list<AllowListIssue>  $issues
     */
    private function checkStructure(AllowList $list, array &$issues): void
    {
        $seenIds = [];
        $reportedIds = [];
        $seenSpans = [];

        foreach ($list->items as $item) {
            if (isset($seenIds[$item->id])) {
                if (! isset($reportedIds[$item->id])) {
                    $this->add($issues, AllowListIssue::ERROR, 'duplicate_id', $item->id);
                    $reportedIds[$item->id] = true;
                }
            }

            $seenIds[$item->id] = true;

            if ($item->decision === AllowListDecision::Trim) {
                $this->add($issues, AllowListIssue::ERROR, 'decision_trim', $item->id);
            }

            if ($item->decision === AllowListDecision::Duplicate && ! $this->isValidDuplicate($list, $item)) {
                $this->add($issues, AllowListIssue::ERROR, 'duplicate_target_invalid', $item->id);
            }

            if ($item->isKeep() && $item->group === AllowListGroup::Quran && $item->quran !== null) {
                $span = $item->quran;
                $key = implode(':', [$span->surah, $span->verseFrom, $span->verseTo, $span->wordFrom ?? '', $span->wordTo ?? '']);

                if (isset($seenSpans[$key])) {
                    $this->add($issues, AllowListIssue::ERROR, 'span_duplicate', $item->id);
                }

                $seenSpans[$key] = true;
            }
        }
    }

    private function isValidDuplicate(AllowList $list, AllowListItem $item): bool
    {
        if ($item->duplicateOf === null || $item->quran === null) {
            return false;
        }

        $target = $list->byId($item->duplicateOf);

        return $target !== null && $target->isKeep() && $target->quran !== null && $item->quran->sameAs($target->quran);
    }

    /**
     * @param  list<AllowListIssue>  $issues
     */
    private function checkQuranItem(AllowListItem $item, array &$issues): void
    {
        if ($item->quran === null) {
            $this->add($issues, AllowListIssue::ERROR, 'missing_field:quran', $item->id);

            return;
        }

        $this->checkSpan($item->quran, $item->id, $issues);
    }

    /**
     * @param  list<AllowListIssue>  $issues
     */
    private function checkMasnunItem(AllowListItem $item, array &$issues): void
    {
        if ($item->sourceFile === null) {
            $this->add($issues, AllowListIssue::ERROR, 'missing_field:source_file', $item->id);

            return;
        }

        $fileNumber = $item->masnunPrimaryId();
        $idNumber = preg_match('/^b-(\d+)$/', $item->id, $matches) === 1 ? (int) $matches[1] : null;

        if ($fileNumber === null || $fileNumber !== $idNumber) {
            $this->add($issues, AllowListIssue::ERROR, 'source_file_invalid', $item->id);
        }

        if ($item->masnunIds === [] || $item->masnunIds[0] !== $fileNumber) {
            $this->add($issues, AllowListIssue::ERROR, 'masnun_ids_invalid', $item->id);
        }

        if ($item->excerpt !== null) {
            $this->add($issues, AllowListIssue::ERROR, 'excerpt_not_allowed', $item->id);
        }

        foreach ($item->refs as $ref) {
            if (preg_match('/^[a-z0-9]+$/', $ref->collection) !== 1 || preg_match('/^[0-9A-Za-z.\-]+$/', $ref->number) !== 1
                || ! in_array($ref->status, ['candidate', 'candidate_renumber_pending', 'reviewed'], true)) {
                $this->add($issues, AllowListIssue::ERROR, 'ref_invalid', $item->id);

                break;
            }
        }

        if ($item->masnunIds === [] || $fileNumber === null) {
            return;
        }

        try {
            foreach ($item->masnunIds as $masnunId) {
                if (! $this->masnun->exists($masnunId)) {
                    $this->add($issues, AllowListIssue::ERROR, 'source_missing', $item->id);

                    return;
                }
            }

            $primary = $item->masnunIds[0];

            if ($this->masnun->arabicText($primary) === '') {
                $this->add($issues, AllowListIssue::ERROR, 'source_empty', $item->id);

                return;
            }

            if ($this->hashFormatOk($item, $issues)) {
                if (! hash_equals((string) $item->sourceTextSha256, $this->masnun->sourceTextSha256($primary))) {
                    $this->add($issues, AllowListIssue::WARNING, 'stale', $item->id);
                }
            }
        } catch (DuasSourceException) {
            $this->add($issues, AllowListIssue::ERROR, 'source_missing', $item->id);
        }
    }

    /**
     * @param  list<AllowListIssue>  $issues
     */
    private function checkHisnItem(AllowListItem $item, array &$issues): void
    {
        if ($item->sunnahHisnNumber === null) {
            $this->add($issues, AllowListIssue::ERROR, 'missing_field:sunnah_hisn_number', $item->id);

            return;
        }

        if ($item->excerpt !== null && $item->renderAsQuran !== null) {
            $this->add($issues, AllowListIssue::ERROR, 'excerpt_and_quran', $item->id);
        }

        try {
            if (! $this->hisn->has($item->sunnahHisnNumber)) {
                $this->add($issues, AllowListIssue::ERROR, 'source_missing', $item->id);

                return;
            }

            $hashOk = $this->hashFormatOk($item, $issues);
            $sourceMatched = $hashOk && hash_equals((string) $item->sourceTextSha256, $this->hisn->sourceTextSha256($item->sunnahHisnNumber));

            if ($hashOk && ! $sourceMatched) {
                $this->add($issues, AllowListIssue::WARNING, 'stale', $item->id);
            }

            if ($item->excerpt !== null) {
                $this->checkExcerpt($item, $item->excerpt, $this->hisn->arabicText($item->sunnahHisnNumber), $sourceMatched, $issues);
            }
        } catch (DuasSourceException) {
            $this->add($issues, AllowListIssue::ERROR, 'source_missing', $item->id);
        }
    }

    /**
     * @param  list<AllowListIssue>  $issues
     */
    private function checkHadithItem(AllowListItem $item, array &$issues): void
    {
        if ($item->excerpt === null) {
            $this->add($issues, AllowListIssue::ERROR, 'missing_field:excerpt', $item->id);

            return;
        }

        $reviewed = array_values(array_filter($item->refs, static fn (AllowListRef $ref): bool => $ref->status === 'reviewed'));

        if (count($reviewed) !== 1 || 'hd-'.$reviewed[0]->collection.'-'.$reviewed[0]->number !== $item->id) {
            $this->add($issues, AllowListIssue::ERROR, 'ref_invalid', $item->id);
        }

        try {
            if (! $this->hadith->has($item->id)) {
                $this->add($issues, AllowListIssue::ERROR, 'source_missing', $item->id);

                return;
            }

            $hashOk = $this->hashFormatOk($item, $issues);
            $sourceMatched = $hashOk && hash_equals((string) $item->sourceTextSha256, $this->hadith->sourceTextSha256($item->id));

            if ($hashOk && ! $sourceMatched) {
                $this->add($issues, AllowListIssue::WARNING, 'stale', $item->id);
            }

            $this->checkExcerpt($item, $item->excerpt, $this->hadith->arabicText($item->id), $sourceMatched, $issues);
        } catch (DuasSourceException) {
            $this->add($issues, AllowListIssue::ERROR, 'source_missing', $item->id);
        }
    }

    /**
     * @param  list<AllowListIssue>  $issues
     */
    private function checkHadeethEncItems(AllowList $list, string $date, array &$issues): void
    {
        $texts = new HadeethEncTexts(SourceCache::path('duas/hadeethenc/'.$date));
        $items = array_filter($list->keep(), static fn (AllowListItem $item): bool => $item->group === AllowListGroup::HadeethEnc);

        if (! $texts->exists()) {
            $this->add($issues, AllowListIssue::WARNING, 'hadeethenc_snapshot_unavailable');

            foreach ($items as $item) {
                $this->add($issues, AllowListIssue::WARNING, 'stale', $item->id);
            }

            return;
        }

        foreach ($items as $item) {
            $this->checkHadeethEncItem($item, $texts, $issues);
        }
    }

    /**
     * @param  list<AllowListIssue>  $issues
     */
    private function checkHadeethEncItem(AllowListItem $item, HadeethEncTexts $texts, array &$issues): void
    {
        if ($item->hadeethencId === null) {
            $this->add($issues, AllowListIssue::ERROR, 'missing_field:hadeethenc_id', $item->id);

            return;
        }

        if (preg_match('/^he-(\d+)$/', $item->id, $matches) !== 1 || (int) $matches[1] !== $item->hadeethencId) {
            $this->add($issues, AllowListIssue::ERROR, 'id_mismatch', $item->id);

            return;
        }

        if (! $texts->has($item->hadeethencId)) {
            $this->add($issues, AllowListIssue::ERROR, 'source_missing', $item->id);

            return;
        }

        if (($item->excerpt !== null) === $item->wholeHadith) {
            $this->add($issues, AllowListIssue::ERROR, 'excerpt_or_whole_required', $item->id);
        }

        try {
            $hashOk = $this->hashFormatOk($item, $issues);
            $sourceMatched = $hashOk && hash_equals((string) $item->sourceTextSha256, $texts->sha256($item->hadeethencId));

            if ($hashOk && ! $sourceMatched) {
                $this->add($issues, AllowListIssue::WARNING, 'stale', $item->id);
            }

            if ($item->excerpt !== null) {
                $this->checkExcerpt($item, $item->excerpt, $texts->hadeeth($item->hadeethencId), $sourceMatched, $issues);
            }
        } catch (DuasSourceException) {
            $this->add($issues, AllowListIssue::ERROR, 'source_missing', $item->id);
        }
    }

    /**
     * Cuts the excerpt once to check its offsets and hash. A mismatch is an error when the source matched, else a warning.
     *
     * @param  list<AllowListIssue>  $issues
     */
    private function checkExcerpt(AllowListItem $item, Excerpt $excerpt, string $sourceText, bool $sourceMatched, array &$issues): void
    {
        try {
            $runs = ExcerptCutter::runs($sourceText, $excerpt);
        } catch (DuasAllowListException) {
            $this->add($issues, AllowListIssue::ERROR, 'excerpt_out_of_range', $item->id);

            return;
        }

        if ($excerpt->edgeTrim !== self::EDGE_TRIM) {
            $this->add($issues, AllowListIssue::ERROR, 'edge_trim_unknown', $item->id);
        }

        if (hash_equals($excerpt->sha256, ExcerptCutter::hash($runs))) {
            return;
        }

        if ($sourceMatched) {
            $this->add($issues, AllowListIssue::ERROR, 'excerpt_hash_mismatch', $item->id);
        } else {
            $this->add($issues, AllowListIssue::WARNING, 'stale_excerpt', $item->id);
        }
    }

    /**
     * Checks the source hash format; reports a missing or malformed hash.
     *
     * @param  list<AllowListIssue>  $issues
     */
    private function hashFormatOk(AllowListItem $item, array &$issues): bool
    {
        if ($item->sourceTextSha256 === null) {
            $this->add($issues, AllowListIssue::ERROR, 'missing_field:source_text_sha256', $item->id);

            return false;
        }

        if (preg_match('/^[0-9a-f]{64}$/', $item->sourceTextSha256) !== 1) {
            $this->add($issues, AllowListIssue::ERROR, 'bad_hash_format', $item->id);

            return false;
        }

        return true;
    }

    /**
     * @param  list<AllowListIssue>  $issues
     */
    private function checkSpan(QuranSpan $span, string $id, array &$issues): void
    {
        if ($span->surah < 1 || $span->surah > ChapterVerseCounts::CHAPTERS) {
            $this->add($issues, AllowListIssue::ERROR, 'span_out_of_range', $id);

            return;
        }

        $verseCount = ChapterVerseCounts::forChapter($span->surah);

        if ($span->verseFrom < 1 || $span->verseFrom > $span->verseTo || $span->verseTo > $verseCount) {
            $this->add($issues, AllowListIssue::ERROR, 'span_out_of_range', $id);

            return;
        }

        $wordFrom = $span->wordFrom;
        $wordTo = $span->wordTo;

        if ($wordFrom === null && $wordTo === null) {
            return;
        }

        if ($wordFrom === null || $wordTo === null) {
            $this->add($issues, AllowListIssue::ERROR, 'words_incomplete', $id);

            return;
        }

        $fromMax = $this->tanzilWords->count($span->surah, $span->verseFrom);
        $toMax = $this->tanzilWords->count($span->surah, $span->verseTo);

        if ($fromMax === null || $toMax === null || $wordFrom < 1 || $wordFrom > $fromMax || $wordTo < 1 || $wordTo > $toMax
            || ($span->verseFrom === $span->verseTo && $wordFrom > $wordTo)) {
            $this->add($issues, AllowListIssue::ERROR, 'words_out_of_range', $id);
        }
    }

    /**
     * @return array<string, int>
     */
    private function counts(AllowList $list): array
    {
        $counts = ['items' => count($list->items), 'keep' => 0, 'drop' => 0, 'duplicate' => 0];

        foreach (AllowListGroup::cases() as $group) {
            $counts[$group->value.'.keep'] = 0;
        }

        $counts['quran_spans_with_words'] = 0;
        $counts['render_as_quran'] = 0;
        $counts['excerpts'] = 0;

        foreach ($list->items as $item) {
            match ($item->decision) {
                AllowListDecision::Keep => $counts['keep']++,
                AllowListDecision::Drop => $counts['drop']++,
                AllowListDecision::Duplicate => $counts['duplicate']++,
                AllowListDecision::Trim => null,
            };

            if (! $item->isKeep()) {
                continue;
            }

            $counts[$item->group->value.'.keep']++;

            if ($item->quran !== null && $item->quran->hasWords()) {
                $counts['quran_spans_with_words']++;
            }

            if ($item->renderAsQuran !== null) {
                $counts['render_as_quran']++;
            }

            if ($item->excerpt !== null) {
                $counts['excerpts']++;
            }
        }

        return $counts;
    }

    /**
     * @param  list<AllowListIssue>  $issues
     */
    private function add(array &$issues, string $severity, string $code, ?string $id = null): void
    {
        $issues[] = new AllowListIssue($severity, $code, $id);
    }
}
