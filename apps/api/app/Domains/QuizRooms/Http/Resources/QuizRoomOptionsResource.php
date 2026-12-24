<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Resources;

use App\Domains\QuizRooms\Data\RoomOptions;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * The room's options (contract §2).
 *
 * @property RoomOptions $resource
 */
final class QuizRoomOptionsResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'mode' => $this->resource->mode->value,
            'teams' => $this->resource->teams,
            'seconds' => $this->resource->seconds,
            'question_count' => $this->resource->questionCount,
            'member_limit' => $this->resource->memberLimit,
            'categories' => $this->resource->categories,
            'difficulty' => $this->resource->difficulty->value,
        ];
    }
}
