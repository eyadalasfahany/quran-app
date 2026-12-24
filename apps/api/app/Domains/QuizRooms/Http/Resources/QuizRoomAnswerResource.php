<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Resources;

use App\Domains\QuizRooms\Data\RoomChange;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * The answer to a question: accepted, the position kept, and whether it is right. `correct` is null in timed until the
 * reveal; in fastest it is known at once (contract §1, §3).
 *
 * @property RoomChange $resource
 */
final class QuizRoomAnswerResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'accepted' => true,
            'position' => $this->resource->position,
            'correct' => $this->resource->correct,
        ];
    }
}
