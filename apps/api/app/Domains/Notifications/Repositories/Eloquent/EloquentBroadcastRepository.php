<?php

declare(strict_types=1);

namespace App\Domains\Notifications\Repositories\Eloquent;

use App\Domains\Notifications\Enums\BroadcastStatus;
use App\Domains\Notifications\Models\Broadcast;
use App\Domains\Notifications\Repositories\Contracts\BroadcastRepository;
use App\Support\Repositories\EloquentRepository;
use Carbon\CarbonImmutable;

/**
 * @extends EloquentRepository<Broadcast>
 */
final class EloquentBroadcastRepository extends EloquentRepository implements BroadcastRepository
{
    protected function model(): string
    {
        return Broadcast::class;
    }

    public function find(int $id): ?Broadcast
    {
        return $this->query()->find($id);
    }

    public function markSendingIfDraft(int $id, int $recipients): bool
    {
        return $this->query()
            ->whereKey($id)
            ->where('status', BroadcastStatus::Draft->value)
            ->update(['status' => BroadcastStatus::Sending->value, 'recipients' => $recipients]) === 1;
    }

    public function markSent(int $id, CarbonImmutable $sentAt): void
    {
        $this->query()
            ->whereKey($id)
            ->where('status', BroadcastStatus::Sending->value)
            ->update(['status' => BroadcastStatus::Sent->value, 'sent_at' => $sentAt]);
    }

    public function updateIfDraft(int $id, array $attributes): bool
    {
        return $this->query()
            ->whereKey($id)
            ->where('status', BroadcastStatus::Draft->value)
            ->update($attributes) === 1;
    }

    public function adjustCounts(int $id, int $accepted, int $failed, int $removed): void
    {
        $this->bump($id, 'accepted', $accepted);
        $this->bump($id, 'failed', $failed);
        $this->bump($id, 'removed', $removed);
    }

    private function bump(int $id, string $column, int $delta): void
    {
        if ($delta > 0) {
            $this->query()->whereKey($id)->increment($column, $delta);
        } elseif ($delta < 0) {
            $this->query()->whereKey($id)->decrement($column, -$delta);
        }
    }
}
