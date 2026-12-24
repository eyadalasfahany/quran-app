<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Resources;

use App\Domains\QuizRooms\Data\RoomView;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * The answer to create and join: the room view and the member token. The token is shown once and never again.
 *
 * @property RoomView $resource
 */
final class QuizRoomJoinedResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'socket_key' => (string) config('broadcasting.connections.reverb.key'),
            'room' => new QuizRoomResource($this->resource),
            'me' => [
                'seat' => $this->resource->seat,
                'answer_position' => $this->resource->answerPosition,
                'answer_correct' => $this->resource->answerCorrect,
            ],
            'token' => (string) $this->resource->token,
        ];
    }
}
