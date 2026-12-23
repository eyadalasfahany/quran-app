<?php

declare(strict_types=1);

namespace App\Domains\Notifications\Repositories\Contracts;

use App\Domains\Notifications\Models\Broadcast;
use Carbon\CarbonImmutable;

interface BroadcastRepository
{
    public function find(int $id): ?Broadcast;

    public function markSendingIfDraft(int $id, int $recipients): bool;

    public function markSent(int $id, CarbonImmutable $sentAt): void;

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function updateIfDraft(int $id, array $attributes): bool;

    /**
     * Adds signed deltas in one atomic step per column.
     */
    public function adjustCounts(int $id, int $accepted, int $failed, int $removed): void;
}
