<?php

declare(strict_types=1);

namespace App\Domains\Announcements\Repositories\Contracts;

use App\Domains\Announcements\Models\Announcement;
use Carbon\CarbonImmutable;

interface AnnouncementRepository
{
    /**
     * The newest announcement live at $now: published, started (or no start) and not ended (or no end), newest by
     * COALESCE(starts_at, published_at), then id. Items are
     * eager-loaded in position order.
     */
    public function newestLive(CarbonImmutable $now): ?Announcement;
}
