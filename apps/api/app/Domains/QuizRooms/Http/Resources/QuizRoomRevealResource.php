<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Resources;

use App\Domains\QuizRooms\Data\GameReveal;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * What a question showed when it closed: the right position and one row per player (contract §2).
 *
 * @property GameReveal $resource
 */
final class QuizRoomRevealResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'right_position' => $this->resource->rightPosition,
            'answers' => QuizRoomRevealRowResource::collection($this->resource->rows),
        ];
    }
}
