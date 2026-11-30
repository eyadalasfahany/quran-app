<?php

declare(strict_types=1);

namespace App\Domains\Announcements\Repositories\Eloquent;

use App\Domains\Announcements\Models\Announcement;
use App\Domains\Announcements\Repositories\Contracts\AnnouncementRepository;
use App\Support\Repositories\EloquentRepository;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;

/**
 * @extends EloquentRepository<Announcement>
 */
final class EloquentAnnouncementRepository extends EloquentRepository implements AnnouncementRepository
{
    protected function model(): string
    {
        return Announcement::class;
    }

    public function newestLive(CarbonImmutable $now): ?Announcement
    {
        return $this->query()
            ->with('items')
            ->where('is_published', true)
            ->where(static fn (Builder $query): Builder => $query->whereNull('starts_at')->orWhere('starts_at', '<=', $now))
            ->where(static fn (Builder $query): Builder => $query->whereNull('ends_at')->orWhere('ends_at', '>', $now))
            ->orderByRaw('COALESCE(starts_at, published_at) DESC')
            ->orderByDesc('id')
            ->first();
    }
}
