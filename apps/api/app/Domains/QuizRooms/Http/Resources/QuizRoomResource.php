<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Resources;

use App\Domains\QuizRooms\Data\RoomView;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * The room as its members see it (contract §2). `code` is null in a public room. `game` is set once a game has started.
 *
 * @property RoomView $resource
 */
final class QuizRoomResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $room = $this->resource->room;

        return [
            'id' => $room->id,
            'seq' => $room->seq,
            'server_time_ms' => $this->resource->nowMs,
            'visibility' => $room->visibility->value,
            'code' => $room->code,
            'invite_key' => $room->inviteKey,
            'channel' => $room->channel(),
            'status' => $room->status->value,
            'options' => new QuizRoomOptionsResource($room->options),
            'host_seat' => $room->hostSeat,
            'members' => QuizRoomMemberResource::collection($this->resource->memberViews()),
            'game' => $room->game === null ? null : new QuizRoomGameResource($this->resource),
            'results' => $room->results === null ? null : new QuizRoomResultsResource($room->results),
        ];
    }
}
