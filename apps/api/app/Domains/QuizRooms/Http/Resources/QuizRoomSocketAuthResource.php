<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Resources;

use App\Domains\QuizRooms\Data\SocketAuth;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * The signature for a presence subscription (contract §3).
 *
 * @property SocketAuth $resource
 */
final class QuizRoomSocketAuthResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'auth' => $this->resource->auth,
            'channel_data' => $this->resource->channelData,
        ];
    }
}
