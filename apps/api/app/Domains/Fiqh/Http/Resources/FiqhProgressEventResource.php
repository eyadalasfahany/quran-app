<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Http\Resources;

use App\Domains\Fiqh\Data\FiqhProgressEventData;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * One progress event: a stage, the branch it concerns (or null) and the milliseconds since the run started.
 *
 * @property FiqhProgressEventData $resource
 */
final class FiqhProgressEventResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array{stage: 'intent'|'condense'|'retrieve'|'rank'|'generate'|'verify'|'grade'|'rewrite'|'fallback'|'summarize'|'judge', branch: 'hanafi'|'maliki'|'shafii'|'hanbali'|'fatwas'|null, at_ms: int}
     */
    public function toArray(Request $request): array
    {
        $event = $this->resource;

        return [
            'stage' => $event->stage->value,
            'branch' => $event->branch?->value,
            'at_ms' => $event->atMs,
        ];
    }
}
