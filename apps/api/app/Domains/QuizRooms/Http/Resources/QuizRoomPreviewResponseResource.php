<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Resources;

use App\Domains\QuizRooms\Data\RoomPreview;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * The preview answer: a room, or (later) a challenge. Only rooms exist so far, so `challenge` is always null.
 *
 * @property RoomPreview $resource
 */
final class QuizRoomPreviewResponseResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'kind' => 'room',
            'room' => new QuizRoomPreviewResource($this->resource),
            'challenge' => null,
        ];
    }
}
