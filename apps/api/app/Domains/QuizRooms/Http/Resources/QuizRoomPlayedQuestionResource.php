<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Resources;

use App\Domains\QuizRooms\Data\PlayedQuestion;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * One played question: its text and options, the right one, and one answer row per player.
 *
 * @property PlayedQuestion $resource
 */
final class QuizRoomPlayedQuestionResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'question_index' => $this->resource->index,
            'question' => new QuizRoomQuestionResource($this->resource->question),
            'reveal' => new QuizRoomRevealResource($this->resource->reveal),
        ];
    }
}
