<?php

declare(strict_types=1);

namespace App\Domains\Announcements\Services;

use App\Domains\Announcements\Data\AnnouncementData;
use App\Domains\Announcements\Data\AnnouncementItemData;
use App\Domains\Announcements\Models\Announcement;
use App\Domains\Announcements\Models\AnnouncementItem;
use App\Domains\Announcements\Repositories\Contracts\AnnouncementRepository;
use Carbon\CarbonImmutable;

/**
 * Read side of «What's new» (ADR 0103, Revision 1): the newest live announcement with its items, or null.
 */
final class AnnouncementService
{
    public function __construct(private readonly AnnouncementRepository $announcements) {}

    public function current(CarbonImmutable $now): ?AnnouncementData
    {
        $announcement = $this->announcements->newestLive($now);

        return $announcement === null ? null : $this->toData($announcement);
    }

    private function toData(Announcement $announcement): AnnouncementData
    {
        return new AnnouncementData(
            id: $announcement->id,
            titleAr: $announcement->title_ar,
            titleEn: $announcement->title_en,
            introAr: $announcement->intro_ar,
            introEn: $announcement->intro_en,
            imageUrl: $announcement->image_key === null ? null : config('admin.r2_public_base').'/'.$announcement->image_key,
            items: array_values(array_map(
                static fn (AnnouncementItem $item): AnnouncementItemData => new AnnouncementItemData(
                    titleAr: $item->title_ar,
                    titleEn: $item->title_en,
                    bodyAr: $item->body_ar,
                    bodyEn: $item->body_en,
                    destination: $item->destination,
                    verseKey: $item->destination->needsVerse() ? $item->verse_key : null,
                ),
                $announcement->items->all(),
            )),
        );
    }
}
