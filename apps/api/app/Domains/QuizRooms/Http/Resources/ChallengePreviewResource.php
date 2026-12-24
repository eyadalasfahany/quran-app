<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Resources;

use App\Domains\QuizRooms\Data\ChallengePreview;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A challenge before joining: the host, the counts and whether it is full. Nothing else (contract §6).
 *
 * @property ChallengePreview $resource
 */
final class ChallengePreviewResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->resource->id,
            'host' => ['icon' => $this->resource->hostIcon->value, 'name' => $this->resource->hostName],
            'player_count' => $this->resource->playerCount,
            'player_limit' => $this->resource->playerLimit,
            'question_count' => $this->resource->questionCount,
            'seconds' => $this->resource->seconds,
            'state' => $this->resource->state->value,
        ];
    }
}
