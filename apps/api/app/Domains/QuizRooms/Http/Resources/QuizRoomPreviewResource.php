<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Resources;

use App\Domains\QuizRooms\Data\RoomPreview;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A room before joining: what a stranger may see. Names are never shown (contract §3).
 *
 * @property RoomPreview $resource
 */
final class QuizRoomPreviewResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->resource->id,
            'visibility' => $this->resource->visibility->value,
            'host' => ['icon' => $this->resource->hostIcon->value, 'name' => $this->resource->hostName],
            'member_count' => $this->resource->memberCount,
            'member_limit' => $this->resource->memberLimit,
            'taken_icons' => $this->resource->takenIcons,
            'state' => $this->resource->state->value,
            'options' => new QuizRoomOptionsResource($this->resource->options),
        ];
    }
}
