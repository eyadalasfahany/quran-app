<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Resources;

use App\Domains\QuizRooms\Data\QuizLookupPreview;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * The preview answer: a room, or a challenge. Exactly one of `room` and `challenge` is set (contract §3, §6).
 *
 * @property QuizLookupPreview $resource
 */
final class QuizRoomPreviewResponseResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $room = $this->resource->room;
        $challenge = $this->resource->challenge;

        return [
            'kind' => $this->resource->kind->value,
            'room' => $room === null ? null : new QuizRoomPreviewResource($room),
            'challenge' => $challenge === null ? null : new ChallengePreviewResource($challenge),
        ];
    }
}
