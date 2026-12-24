<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Resources;

use App\Domains\QuizRooms\Data\MemberView;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * One member of the room, with the score and answer time of the current game.
 *
 * @property MemberView $resource
 */
final class QuizRoomMemberResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $member = $this->resource->member;

        return [
            'seat' => $member->seat,
            'icon' => $member->icon->value,
            'name' => $member->name,
            'team' => $member->team?->value,
            'ready' => $member->ready,
            'online' => $member->online,
            'score' => $this->resource->score,
            'answer_ms' => $this->resource->answerMs,
        ];
    }
}
