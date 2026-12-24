<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Resources;

use App\Domains\QuizRooms\Data\RankRow;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * One line of the ranking. A player who left keeps the icon and name they had.
 *
 * @property RankRow $resource
 */
final class QuizRoomRankResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'rank' => $this->resource->rank,
            'seat' => $this->resource->seat,
            'icon' => $this->resource->icon->value,
            'name' => $this->resource->name,
            'team' => $this->resource->team?->value,
            'score' => $this->resource->score,
            'answer_ms' => $this->resource->answerMs,
        ];
    }
}
