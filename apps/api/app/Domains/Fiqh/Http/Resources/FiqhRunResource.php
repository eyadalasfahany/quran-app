<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Http\Resources;

use App\Domains\Fiqh\Data\FiqhRunData;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * One run, as the app reads it. The answer is present when the run is partial or done; error_code only when it failed.
 *
 * @property FiqhRunData $resource
 */
final class FiqhRunResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array{
     *     id: string,
     *     status: 'queued'|'running'|'partial'|'done'|'failed',
     *     progress: list<array{stage: 'intent'|'condense'|'retrieve'|'rank'|'generate'|'verify'|'grade'|'rewrite'|'fallback'|'summarize'|'judge', branch: 'hanafi'|'maliki'|'shafii'|'hanbali'|'fatwas'|null, at_ms: int}>,
     *     answer: array{question: string, summary: array{sentences: list<array{text: string, cites: list<int>}>}|null, summary_dropped: bool, summary_pending: bool, focus_pending: bool, sections: list<array{branch: 'hanafi'|'maliki'|'shafii'|'hanbali'|'fatwas', status: 'answered'|'nearest'|'none', quotes: list<array{number: int, quote: string, passage_id: string, citation: string, book: string, author: string, volume: int|null, page_start: int|null, page_end: int|null, url: string, focus: array{start: int, end: int}|null, links: list<array{kind: 'ayah'|'hadith', start: int, end: int, verse_key: string|null, collection: string|null, hadith_number: string|null}>}>, nearest: list<string>, error: string|null, counts: array{dropped: int, rejected: int}}>, narrowed_to: list<'hanafi'|'maliki'|'shafii'|'hanbali'|'fatwas'>|null, offers: list<string>, elapsed_seconds: float, api_requests: int}|null,
     *     error_code: 'run_failed'|'timeout'|null,
     *     out_of_scope: array{reply: string|null}|null
     * }
     */
    public function toArray(Request $request): array
    {
        $run = $this->resource;
        $answer = $run->answer;
        $outOfScope = $run->outOfScope;
        $progress = [];

        foreach ($run->progress as $event) {
            $progress[] = (new FiqhProgressEventResource($event))->toArray($request);
        }

        return [
            'id' => $run->id,
            'status' => $run->status->value,
            'progress' => $progress,
            'answer' => $answer === null ? null : (new FiqhAnswerResource($answer))->toArray($request),
            'error_code' => $run->errorCode?->value,
            'out_of_scope' => $outOfScope === null ? null : ['reply' => $outOfScope->reply],
        ];
    }
}
