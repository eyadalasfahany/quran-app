<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Resources;

use App\Domains\QuizRooms\Data\RoomGame;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Every question of a finished game with everyone's answers (contract §3).
 *
 * @property RoomGame $resource
 */
final class QuizRoomGameAnswersResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array{game_number: int, questions: mixed}
     */
    public function toArray(Request $request): array
    {
        return [
            'game_number' => $this->resource->number,
            'questions' => QuizRoomPlayedQuestionResource::collection($this->resource->playedQuestions()),
        ];
    }
}
