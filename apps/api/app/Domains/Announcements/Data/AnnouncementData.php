<?php

declare(strict_types=1);

namespace App\Domains\Announcements\Data;

use Spatie\LaravelData\Data;

/**
 * The live release note the app shows once (ADR 0103, Revision 1). imageUrl is absolute; items are in position order.
 */
final class AnnouncementData extends Data
{
    /**
     * @param  list<AnnouncementItemData>  $items
     */
    public function __construct(
        public readonly int $id,
        public readonly string $titleAr,
        public readonly string $titleEn,
        public readonly ?string $introAr,
        public readonly ?string $introEn,
        public readonly ?string $imageUrl,
        public readonly array $items,
    ) {}
}
