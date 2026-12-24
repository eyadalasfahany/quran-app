<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Resources;

use App\Domains\QuizRooms\Data\RoomView;
use App\Domains\QuizRooms\Enums\RoomStatus;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * The game as the room shows it (contract §2). `reveal` is set only in reveal and finished; the right answer is in no other
 * field. `answered_seats` lists who answered the current question.
 *
 * @property RoomView $resource
 */
final class QuizRoomGameResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $room = $this->resource->room;
        $game = $room->game;
        $question = $game?->currentQuestion();
        $revealed = $room->status === RoomStatus::Reveal
            || $room->status === RoomStatus::Finished;

        return [
            'number' => $game?->number,
            'question_index' => $game?->questionIndex,
            'question_count' => $game === null ? 0 : count($game->questions),
            'starts_at_ms' => $game?->startsAtMs,
            'closes_at_ms' => $game?->closesAtMs,
            'next_at_ms' => $game?->nextAtMs,
            'question' => $question === null ? null : new QuizRoomQuestionResource($question),
            'answered_seats' => $this->resource->answeredSeats(),
            'reveal' => $revealed && $game?->reveal !== null ? new QuizRoomRevealResource($game->reveal) : null,
        ];
    }
}
