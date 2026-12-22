<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Http\Resources;

use App\Domains\Fiqh\Data\FiqhAnswerData;
use App\Domains\Fiqh\Enums\FiqhBranch;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * The answer of a partial or done run: the optional machine summary, the sections and the dev counters.
 *
 * @property FiqhAnswerData $resource
 */
final class FiqhAnswerResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array{
     *     question: string,
     *     summary: array{sentences: list<array{text: string, cites: list<int>}>}|null,
     *     summary_dropped: bool,
     *     summary_pending: bool,
     *     focus_pending: bool,
     *     sections: list<array{branch: 'hanafi'|'maliki'|'shafii'|'hanbali'|'fatwas', status: 'answered'|'nearest'|'none', quotes: list<array{number: int, quote: string, passage_id: string, citation: string, book: string, author: string, volume: int|null, page_start: int|null, page_end: int|null, url: string, focus: array{start: int, end: int}|null, links: list<array{kind: 'ayah'|'hadith', start: int, end: int, verse_key: string|null, collection: string|null, hadith_number: string|null}>}>, nearest: list<string>, error: string|null, counts: array{dropped: int, rejected: int}}>,
     *     narrowed_to: list<'hanafi'|'maliki'|'shafii'|'hanbali'|'fatwas'>|null,
     *     mode: 'fast'|'detailed',
     *     filtered: bool,
     *     offers: list<string>,
     *     pending_sections: list<'hanafi'|'maliki'|'shafii'|'hanbali'|'fatwas'>,
     *     elapsed_seconds: float,
     *     api_requests: int
     * }
     */
    public function toArray(Request $request): array
    {
        $answer = $this->resource;
        $summary = $answer->summary;
        $sentences = [];
        $sections = [];

        if ($summary !== null) {
            foreach ($summary->sentences as $sentence) {
                $sentences[] = (new FiqhSummarySentenceResource($sentence))->toArray($request);
            }
        }

        foreach ($answer->sections as $section) {
            $sections[] = (new FiqhSectionResource($section))->toArray($request);
        }

        return [
            'question' => $answer->question,
            'summary' => $summary === null ? null : ['sentences' => $sentences],
            'summary_dropped' => $answer->summaryDropped,
            'summary_pending' => $answer->summaryPending,
            'focus_pending' => $answer->focusPending,
            'sections' => $sections,
            /** @var list<'hanafi'|'maliki'|'shafii'|'hanbali'|'fatwas'>|null */
            'narrowed_to' => $answer->narrowedTo === null ? null : array_map(static fn (FiqhBranch $branch): string => $branch->value, $answer->narrowedTo),
            'mode' => $answer->mode->value,
            'filtered' => $answer->filtered,
            'offers' => $answer->offers,
            /** @var list<'hanafi'|'maliki'|'shafii'|'hanbali'|'fatwas'> */
            'pending_sections' => array_map(static fn (FiqhBranch $branch): string => $branch->value, $answer->pendingSections),
            'elapsed_seconds' => $answer->elapsedSeconds,
            'api_requests' => $answer->apiRequests,
        ];
    }
}
