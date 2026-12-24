<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Resources;

use App\Domains\QuizRooms\Data\RevealRow;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * One player's line in a reveal.
 *
 * @property RevealRow $resource
 */
final class QuizRoomRevealRowResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'seat' => $this->resource->seat,
            'position' => $this->resource->position,
            'correct' => $this->resource->correct,
            'scored' => $this->resource->scored,
            'answer_ms' => $this->resource->answerMs,
        ];
    }
}
