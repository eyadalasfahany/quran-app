<?php

declare(strict_types=1);

namespace App\Domains\Announcements\Http\Resources;

use App\Domains\Announcements\Data\AnnouncementItemData;
use App\Domains\Announcements\Enums\AnnouncementDestination;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @property AnnouncementItemData $resource
 */
final class AnnouncementItemResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array{
     *     title: array{ar: string, en: string},
     *     body: array{ar: string, en: string},
     *     destination: AnnouncementDestination,
     *     verse_key: string|null
     * }
     */
    public function toArray(Request $request): array
    {
        $item = $this->resource;

        return [
            'title' => ['ar' => $item->titleAr, 'en' => $item->titleEn],
            'body' => ['ar' => $item->bodyAr, 'en' => $item->bodyEn],
            'destination' => $item->destination,
            'verse_key' => $item->verseKey,
        ];
    }
}
