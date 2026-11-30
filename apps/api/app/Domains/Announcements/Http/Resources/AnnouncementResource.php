<?php

declare(strict_types=1);

namespace App\Domains\Announcements\Http\Resources;

use App\Domains\Announcements\Data\AnnouncementData;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @property AnnouncementData $resource
 */
final class AnnouncementResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array{
     *     id: int,
     *     title: array{ar: string, en: string},
     *     intro: array{ar: string, en: string}|null,
     *     image_url: string|null,
     *     items: AnonymousResourceCollection
     * }
     */
    public function toArray(Request $request): array
    {
        $data = $this->resource;

        return [
            'id' => $data->id,
            'title' => ['ar' => $data->titleAr, 'en' => $data->titleEn],
            'intro' => $data->introAr === null || $data->introEn === null ? null : ['ar' => (string) $data->introAr, 'en' => (string) $data->introEn],
            'image_url' => $data->imageUrl,
            'items' => AnnouncementItemResource::collection($data->items),
        ];
    }
}
