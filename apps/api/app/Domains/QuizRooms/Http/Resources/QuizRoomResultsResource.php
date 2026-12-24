<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Resources;

use App\Domains\QuizRooms\Data\RoomResults;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * The finished game's ranking and winners (contract §2).
 *
 * @property RoomResults $resource
 */
final class QuizRoomResultsResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $scores = $this->resource->teamScores;

        return [
            'ranking' => QuizRoomRankResource::collection($this->resource->ranking),
            'winner_seats' => $this->resource->winnerSeats,
            'winning_team' => $this->resource->winningTeam?->value,
            'team_scores' => $scores === null ? null : [
                'green' => ['points' => $scores->green->points, 'percent' => $scores->green->percent],
                'gold' => ['points' => $scores->gold->points, 'percent' => $scores->gold->percent],
            ],
        ];
    }
}
