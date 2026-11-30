<?php

declare(strict_types=1);

namespace App\Domains\Announcements\Data;

use App\Domains\Announcements\Enums\AnnouncementDestination;
use Spatie\LaravelData\Data;

/**
 * One item of the live announcement. verseKey is null unless the destination needs a verse.
 */
final class AnnouncementItemData extends Data
{
    public function __construct(
        public readonly string $titleAr,
        public readonly string $titleEn,
        public readonly string $bodyAr,
        public readonly string $bodyEn,
        public readonly AnnouncementDestination $destination,
        public readonly ?string $verseKey,
    ) {}
}
