<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Resources;

use App\Domains\QuizRooms\Data\GameOption;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * One option of a question, without whether it is right.
 *
 * @property GameOption $resource
 */
final class QuizRoomOptionResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'position' => $this->resource->position,
            'text' => $this->resource->text,
        ];
    }
}
