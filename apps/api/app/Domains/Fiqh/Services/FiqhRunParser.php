<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Services;

use App\Domains\Fiqh\Data\FiqhAnswerData;
use App\Domains\Fiqh\Data\FiqhNearestPassageData;
use App\Domains\Fiqh\Data\FiqhOutOfScopeData;
use App\Domains\Fiqh\Data\FiqhProgressEventData;
use App\Domains\Fiqh\Data\FiqhQuoteData;
use App\Domains\Fiqh\Data\FiqhQuoteFocusData;
use App\Domains\Fiqh\Data\FiqhQuoteLinkData;
use App\Domains\Fiqh\Data\FiqhRunData;
use App\Domains\Fiqh\Data\FiqhSectionCountsData;
use App\Domains\Fiqh\Data\FiqhSectionData;
use App\Domains\Fiqh\Data\FiqhSummaryData;
use App\Domains\Fiqh\Data\FiqhSummarySentenceData;
use App\Domains\Fiqh\Enums\FiqhAnswerMode;
use App\Domains\Fiqh\Enums\FiqhBranch;
use App\Domains\Fiqh\Enums\FiqhQuoteLinkKind;
use App\Domains\Fiqh\Enums\FiqhRunErrorCode;
use App\Domains\Fiqh\Enums\FiqhRunStatus;
use App\Domains\Fiqh\Enums\FiqhSectionStatus;
use App\Domains\Fiqh\Enums\FiqhStage;
use App\Integrations\FiqhAgent\FiqhAgentUnavailableException;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;

/**
 * Checks the service's run body against the contract and builds the Data objects from the checked fields only,
 * so an unknown field never reaches the app. A body that does not match is unavailable (503), never passed on.
 */
final class FiqhRunParser
{
    /** A surah number 1–114, then an ayah number 1–286 (the longest surah, Al-Baqarah, has 286 ayat). */
    private const string VERSE_KEY_PATTERN = '/^([1-9]\d{0,2}):([1-9]\d{0,2})$/D';

    /** Digits, optionally «.digits» or «/digits», optionally « (digits)», as the collections number their hadith (ADR 0113). */
    private const string HADITH_NUMBER_PATTERN = '/^\d+(?:[.\/]\d+)?(?: \(\d+\))?$/D';

    private const int HADITH_NUMBER_MAX_LENGTH = 32;

    /**
     * @param  array<string, mixed>  $payload
     *
     * @throws FiqhAgentUnavailableException
     */
    public function parse(array $payload, string $requestedId): FiqhRunData
    {
        $validated = $this->validated($payload, $this->runRules());

        if ($validated['id'] !== $requestedId) {
            throw new FiqhAgentUnavailableException;
        }

        $status = FiqhRunStatus::from($validated['status']);
        $answer = $validated['answer'] ?? null;
        $errorCode = $validated['error_code'] ?? null;
        $outOfScope = $validated['out_of_scope'] ?? null;

        // An out-of-scope run is done with no answer; it is the only done run that may have none.
        $answerExpected = ($status === FiqhRunStatus::Done && ! is_array($outOfScope))
            || $status === FiqhRunStatus::Partial;

        if ($answerExpected !== is_array($answer)
            || ($status === FiqhRunStatus::Failed) !== is_string($errorCode)
            || (is_array($outOfScope) && ($status !== FiqhRunStatus::Done || is_array($answer)))
        ) {
            throw new FiqhAgentUnavailableException;
        }

        if (is_array($answer)) {
            $this->assertSummaryPending($status, $answer);
            $this->assertSectionCount($answer);
        }

        return new FiqhRunData(
            id: $validated['id'],
            status: $status,
            progress: array_values(array_map($this->progressEvent(...), $validated['progress'])),
            answer: is_array($answer) ? $this->answer($answer) : null,
            errorCode: is_string($errorCode) ? FiqhRunErrorCode::from($errorCode) : null,
            outOfScope: is_array($outOfScope) ? new FiqhOutOfScopeData($outOfScope['reply'] ?? null) : null,
        );
    }

    /**
     * @param  array<string, mixed>  $payload
     * @param  array<string, mixed>  $rules
     * @return array<string, mixed>
     *
     * @throws FiqhAgentUnavailableException
     */
    private function validated(array $payload, array $rules): array
    {
        $validator = Validator::make($payload, $rules);

        if ($validator->fails()) {
            throw new FiqhAgentUnavailableException;
        }

        return $validator->validated();
    }

    /**
     * A partial answer has no summary yet; a done answer has none pending (ADR 0106 decision 8, the two-part answer).
     *
     * @param  array<string, mixed>  $answer
     *
     * @throws FiqhAgentUnavailableException
     */
    private function assertSummaryPending(FiqhRunStatus $status, array $answer): void
    {
        $pending = $answer['summary_pending'];
        $summaryPresent = ($answer['summary'] ?? null) !== null;
        $dropped = $answer['summary_dropped'];

        $valid = match ($status) {
            FiqhRunStatus::Partial => $pending === true && ! $summaryPresent && $dropped === false,
            FiqhRunStatus::Done => $pending === false,
            default => true,
        };

        if (! $valid) {
            throw new FiqhAgentUnavailableException;
        }
    }

    /**
     * An answer lists all five branches (shown or pending, ADR 0131), unless it is narrowed to the branches the user named, or filtered to those the
     * asker left ticked in the source sheet (ADR 0114). Distinct branches, one or more, are checked by the rules.
     *
     * @param  array<string, mixed>  $answer
     *
     * @throws FiqhAgentUnavailableException
     */
    private function assertSectionCount(array $answer): void
    {
        $narrowed = $answer['narrowed_to'] ?? null;
        $filtered = ($answer['filtered'] ?? false) === true;
        // ADR 0131: while the later sections are still being searched, they are listed as pending, never shown twice
        $pending = is_array($answer['pending_sections'] ?? null) ? array_values($answer['pending_sections']) : [];
        $shown = array_column($answer['sections'], 'branch');

        if (array_intersect($shown, $pending) !== []) {
            throw new FiqhAgentUnavailableException;
        }

        if ($narrowed === null && ! $filtered && count($shown) + count($pending) !== count(FiqhBranch::cases())) {
            throw new FiqhAgentUnavailableException;
        }

        // A narrowed answer lists exactly the branches it names, no more and no fewer.
        if (is_array($narrowed)) {
            $listed = [...$shown, ...$pending];
            sort($listed);
            $named = array_values($narrowed);
            sort($named);

            if ($listed !== $named) {
                throw new FiqhAgentUnavailableException;
            }
        }
    }

    /**
     * @param  array<string, mixed>  $event
     */
    private function progressEvent(array $event): FiqhProgressEventData
    {
        return new FiqhProgressEventData(
            stage: FiqhStage::from($event['stage']),
            branch: isset($event['branch']) ? FiqhBranch::from($event['branch']) : null,
            atMs: $event['at_ms'],
        );
    }

    /**
     * @param  array<string, mixed>  $answer
     */
    private function answer(array $answer): FiqhAnswerData
    {
        $summary = $answer['summary'] ?? null;

        return new FiqhAnswerData(
            question: $answer['question'],
            summary: is_array($summary) ? new FiqhSummaryData(array_values(array_map(
                static fn (array $sentence): FiqhSummarySentenceData => new FiqhSummarySentenceData(
                    text: $sentence['text'],
                    cites: array_values($sentence['cites']),
                ),
                $summary['sentences'],
            ))) : null,
            summaryDropped: $answer['summary_dropped'],
            summaryPending: $answer['summary_pending'],
            sections: array_values(array_map($this->section(...), $answer['sections'])),
            narrowedTo: isset($answer['narrowed_to']) && is_array($answer['narrowed_to'])
                ? array_map(static fn (string $branch): FiqhBranch => FiqhBranch::from($branch), array_values($answer['narrowed_to']))
                : null,
            elapsedSeconds: (float) $answer['elapsed_seconds'],
            apiRequests: $answer['api_requests'],
            focusPending: $answer['focus_pending'] ?? false,
            mode: FiqhAnswerMode::from($answer['mode'] ?? FiqhAnswerMode::Detailed->value),
            filtered: $answer['filtered'] ?? false,
            offers: array_values(array_map(static fn (string $offer): string => $offer, $answer['offers'] ?? [])),
            pendingSections: array_values(array_map(
                static fn (string $branch): FiqhBranch => FiqhBranch::from($branch),
                $answer['pending_sections'] ?? [],
            )),
        );
    }

    /**
     * The highlight is read only when it is a pair of ints inside the quote; anything else is no highlight (ADR 0110).
     *
     * @param  array<string, mixed>  $quote
     */
    private function focus(array $quote): ?FiqhQuoteFocusData
    {
        $focus = $quote['focus'] ?? null;

        if (! is_array($focus) || ! is_int($focus['start'] ?? null) || ! is_int($focus['end'] ?? null)) {
            return null;
        }

        $start = $focus['start'];
        $end = $focus['end'];

        if ($start < 0 || $start >= $end || $end > mb_strlen($quote['quote'], 'UTF-8')) {
            return null;
        }

        return new FiqhQuoteFocusData(start: $start, end: $end);
    }

    /**
     * The links of a quote, each checked alone: a link that fails a rule is dropped and the quote stays (ADR 0113).
     * The kept links are in start order and never overlap; a link that overlaps an earlier kept one is dropped.
     *
     * @param  array<string, mixed>  $quote
     * @return list<FiqhQuoteLinkData>
     */
    private function links(array $quote): array
    {
        $links = $quote['links'] ?? [];

        if (! is_array($links)) {
            return [];
        }

        $length = mb_strlen($quote['quote'], 'UTF-8');
        $valid = array_values(array_filter(array_map(
            fn (mixed $link): ?FiqhQuoteLinkData => $this->link($link, $length),
            $links,
        )));
        usort($valid, static fn (FiqhQuoteLinkData $a, FiqhQuoteLinkData $b): int => $a->start <=> $b->start);

        $kept = [];
        $lastEnd = 0;

        foreach ($valid as $link) {
            if ($link->start < $lastEnd) {
                continue;
            }

            $kept[] = $link;
            $lastEnd = $link->end;
        }

        return $kept;
    }

    /**
     * One link, or null when it breaks a rule. The rules are the plan's §4.4: a known kind, integer offsets inside the quote,
     * and the fields of its own kind only.
     *
     * @param  int  $length  the quote's length in code points
     */
    private function link(mixed $link, int $length): ?FiqhQuoteLinkData
    {
        if (! is_array($link) || ! is_string($link['kind'] ?? null) || ! is_int($link['start'] ?? null) || ! is_int($link['end'] ?? null)) {
            return null;
        }

        $kind = FiqhQuoteLinkKind::tryFrom($link['kind']);
        $start = $link['start'];
        $end = $link['end'];

        if ($kind === null || $start < 0 || $start >= $end || $end > $length) {
            return null;
        }

        $verseKey = $link['verse_key'] ?? null;
        $collection = $link['collection'] ?? null;
        $hadithNumber = $link['hadith_number'] ?? null;

        if ($kind === FiqhQuoteLinkKind::Ayah) {
            if (! is_string($verseKey) || ! $this->isVerseKey($verseKey) || $collection !== null || $hadithNumber !== null) {
                return null;
            }

            return new FiqhQuoteLinkData(kind: $kind, start: $start, end: $end, verseKey: $verseKey);
        }

        if ($verseKey !== null || ! is_string($collection) || ! in_array($collection, config('hadith.collections', []), true)
            || ! is_string($hadithNumber) || ! $this->isHadithNumber($hadithNumber)
        ) {
            return null;
        }

        return new FiqhQuoteLinkData(kind: $kind, start: $start, end: $end, collection: $collection, hadithNumber: $hadithNumber);
    }

    private function isVerseKey(string $verseKey): bool
    {
        if (preg_match(self::VERSE_KEY_PATTERN, $verseKey, $matches) !== 1) {
            return false;
        }

        return (int) $matches[1] <= 114 && (int) $matches[2] <= 286;
    }

    private function isHadithNumber(string $hadithNumber): bool
    {
        return $hadithNumber !== ''
            && mb_strlen($hadithNumber, 'UTF-8') <= self::HADITH_NUMBER_MAX_LENGTH
            && preg_match(self::HADITH_NUMBER_PATTERN, $hadithNumber) === 1;
    }

    /**
     * @param  array<string, mixed>  $section
     */
    private function section(array $section): FiqhSectionData
    {
        return new FiqhSectionData(
            branch: FiqhBranch::from($section['branch']),
            status: FiqhSectionStatus::from($section['status']),
            quotes: array_values(array_map(
                fn (array $quote): FiqhQuoteData => new FiqhQuoteData(
                    number: $quote['number'],
                    quote: $quote['quote'],
                    passageId: $quote['passage_id'],
                    citation: $quote['citation'],
                    book: $quote['book'],
                    author: $quote['author'],
                    volume: $quote['volume'],
                    pageStart: $quote['page_start'],
                    pageEnd: $quote['page_end'],
                    url: $quote['url'],
                    focus: $this->focus($quote),
                    links: $this->links($quote),
                ),
                $section['quotes'],
            )),
            nearest: array_values($section['nearest']),
            error: $section['error'],
            counts: new FiqhSectionCountsData(
                dropped: $section['counts']['dropped'],
                rejected: $section['counts']['rejected'],
            ),
            nearestPassages: array_values(array_map(
                fn (array $passage): FiqhNearestPassageData => new FiqhNearestPassageData(
                    passageId: $passage['passage_id'],
                    citation: $passage['citation'],
                    book: $passage['book'],
                    author: $passage['author'],
                    volume: $passage['volume'],
                    pageStart: $passage['page_start'],
                    pageEnd: $passage['page_end'],
                    url: $passage['url'],
                    text: $passage['text'],
                ),
                $section['nearest_passages'] ?? [],
            )),
        );
    }

    /**
     * @return array<string, mixed>
     */
    private function runRules(): array
    {
        $branches = array_column(FiqhBranch::cases(), 'value');
        $stages = array_column(FiqhStage::cases(), 'value');

        return [
            'id' => ['required', 'string', 'uuid'],
            'status' => ['required', Rule::in(array_column(FiqhRunStatus::cases(), 'value'))],
            'progress' => ['present', 'array'],
            'progress.*.stage' => ['required', Rule::in($stages)],
            'progress.*.branch' => ['nullable', Rule::in($branches)],
            'progress.*.at_ms' => ['required', 'integer', 'min:0'],
            'answer' => ['nullable', 'array'],
            'out_of_scope' => ['nullable', 'array'],
            // sometimes, not present: out_of_scope may be null or absent, and then there is no reply key to check
            'out_of_scope.reply' => ['sometimes', 'nullable', 'string', 'max:300'],
            'answer.question' => ['required_with:answer', 'string'],
            'answer.summary' => ['nullable', 'array'],
            'answer.summary.sentences' => ['required_with:answer.summary', 'array'],
            'answer.summary.sentences.*.text' => ['required', 'string'],
            'answer.summary.sentences.*.cites' => ['present', 'array'],
            'answer.summary.sentences.*.cites.*' => ['integer'],
            'answer.summary_dropped' => ['required_with:answer', 'boolean'],
            'answer.summary_pending' => ['required_with:answer', 'boolean'],
            // follow-up questions (ADR 0127); absent from a service that predates them
            'answer.offers' => ['sometimes', 'array', 'max:3'],
            'answer.offers.*' => ['string', 'max:200'],
            'answer.pending_sections' => ['sometimes', 'array', 'max:'.count($branches)],
            'answer.pending_sections.*' => ['string', Rule::in($branches), 'distinct'],
            'answer.sections' => ['required_with:answer', 'array', 'min:1', 'max:'.count($branches)],
            'answer.sections.*.branch' => ['required', Rule::in($branches), 'distinct'],
            'answer.sections.*.status' => ['required', Rule::in(array_column(FiqhSectionStatus::cases(), 'value'))],
            'answer.sections.*.quotes' => ['present', 'array'],
            'answer.sections.*.quotes.*.number' => ['required', 'integer'],
            // present, not required: an empty list or an empty quote is valid; a missing key is not
            'answer.sections.*.quotes.*.quote' => ['present', 'string'],
            'answer.sections.*.quotes.*.passage_id' => ['present', 'string'],
            'answer.sections.*.quotes.*.citation' => ['present', 'string'],
            'answer.sections.*.quotes.*.book' => ['present', 'string'],
            'answer.sections.*.quotes.*.author' => ['present', 'string'],
            'answer.sections.*.quotes.*.volume' => ['present', 'nullable', 'integer'],
            'answer.sections.*.quotes.*.page_start' => ['present', 'nullable', 'integer'],
            'answer.sections.*.quotes.*.page_end' => ['present', 'nullable', 'integer'],
            'answer.sections.*.quotes.*.url' => ['present', 'string'],
            // sometimes, not present: an older service build sends no focus; a bad value is read as null, not refused
            'answer.sections.*.quotes.*.focus' => ['sometimes', 'nullable'],
            // sometimes, not present: an older service build sends no links; a bad value or a bad link is dropped, never refused
            'answer.sections.*.quotes.*.links' => ['sometimes', 'nullable'],
            'answer.sections.*.nearest' => ['present', 'array'],
            'answer.sections.*.nearest.*' => ['string'],
            // sometimes, not present: an older service build sends no nearest_passages
            'answer.sections.*.nearest_passages' => ['sometimes', 'array'],
            'answer.sections.*.nearest_passages.*.passage_id' => ['required', 'string'],
            'answer.sections.*.nearest_passages.*.citation' => ['present', 'string'],
            'answer.sections.*.nearest_passages.*.book' => ['present', 'string'],
            'answer.sections.*.nearest_passages.*.author' => ['present', 'string'],
            'answer.sections.*.nearest_passages.*.volume' => ['present', 'nullable', 'integer'],
            'answer.sections.*.nearest_passages.*.page_start' => ['present', 'nullable', 'integer'],
            'answer.sections.*.nearest_passages.*.page_end' => ['present', 'nullable', 'integer'],
            'answer.sections.*.nearest_passages.*.url' => ['present', 'string'],
            'answer.sections.*.nearest_passages.*.text' => ['required', 'string'],
            'answer.sections.*.error' => ['present', 'nullable', 'string'],
            'answer.sections.*.counts.dropped' => ['required', 'integer'],
            'answer.sections.*.counts.rejected' => ['required', 'integer'],
            // sometimes, not present: a narrowed answer lists only the branches the user named (ADR 0114)
            'answer.narrowed_to' => ['sometimes', 'nullable', 'array', 'min:1', 'max:'.count($branches)],
            'answer.narrowed_to.*' => ['required', Rule::in($branches), 'distinct'],
            'answer.elapsed_seconds' => ['required_with:answer', 'numeric'],
            'answer.api_requests' => ['required_with:answer', 'integer'],
            // sometimes, not present: an older service build sends no focus_pending, which means false
            'answer.focus_pending' => ['sometimes', 'boolean'],
            // sometimes, not present: absent means a detailed answer over every source, as before ADR 0114
            'answer.mode' => ['sometimes', Rule::enum(FiqhAnswerMode::class)],
            'answer.filtered' => ['sometimes', 'boolean'],
            'error_code' => ['nullable', Rule::in(array_column(FiqhRunErrorCode::cases(), 'value'))],
        ];
    }
}
