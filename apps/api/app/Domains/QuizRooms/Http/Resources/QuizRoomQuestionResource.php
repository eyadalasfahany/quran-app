<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Resources;

use App\Domains\QuizRooms\Data\GameQuestion;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * The question the players see: its text and its three options, never which one is right (contract §1).
 *
 * @property GameQuestion $resource
 */
final class QuizRoomQuestionResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'key' => $this->resource->key,
            'category_slug' => $this->resource->categorySlug,
            'category_name' => $this->resource->categoryName,
            'difficulty' => $this->resource->difficulty,
            'text' => $this->resource->text,
            'options' => QuizRoomOptionResource::collection($this->resource->options),
        ];
    }
}
